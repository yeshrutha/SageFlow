import os
import sys
import sagemaker
from sagemaker.workflow.parameters import ParameterString
from sagemaker.workflow.pipeline import Pipeline
from sagemaker.workflow.steps import ProcessingStep, TrainingStep
from sagemaker.workflow.conditions import ConditionGreaterThanOrEqualTo
from sagemaker.workflow.condition_step import ConditionStep
from sagemaker.workflow.functions import JsonGet
from sagemaker.model_metrics import MetricsSource, ModelMetrics
from sagemaker.workflow.step_collections import RegisterModel
from sagemaker.sklearn.processing import SKLearnProcessor
from sagemaker.estimator import Estimator
from sagemaker.processing import ScriptProcessor, ProcessingInput, ProcessingOutput

def get_pipeline(
    role_arn,
    pipeline_name="ChurnPredictionPipeline",
    default_bucket="sagemaker-churn-pipeline-bucket",
    model_package_group_name="ChurnModelPackageGroup",
    region="us-east-1"
):
    """
    Creates a SageMaker Pipeline instance containing processing, training,
    evaluation, condition, and registration steps.
    """
    sagemaker_session = sagemaker.Session(
        default_bucket=default_bucket
    )
    
    # 1. Pipeline Parameters
    input_data_url = ParameterString(
        name="InputDataUrl",
        default_value=f"s3://{default_bucket}/raw-data/sample_churn.csv"
    )
    
    processing_instance_type = ParameterString(
        name="ProcessingInstanceType",
        default_value="ml.m5.large"
    )
    
    training_instance_type = ParameterString(
        name="TrainingInstanceType",
        default_value="ml.m5.large"
    )
    
    model_approval_status = ParameterString(
        name="ModelApprovalStatus",
        default_value="PendingManualApproval"
    )
    
    # 2. Preprocessing Step
    # Using an SKLearn Processor to run preprocess.py
    sklearn_processor = SKLearnProcessor(
        framework_version="1.0-1",
        role=role_arn,
        instance_type=processing_instance_type,
        instance_count=1,
        base_job_name="churn-preprocess",
        sagemaker_session=sagemaker_session
    )
    
    step_preprocess = ProcessingStep(
        name="PreprocessChurnData",
        processor=sklearn_processor,
        inputs=[
            ProcessingInput(source=input_data_url, destination="/opt/ml/processing/input")
        ],
        outputs=[
            ProcessingOutput(output_name="train", source="/opt/ml/processing/train"),
            ProcessingOutput(output_name="validation", source="/opt/ml/processing/validation"),
            ProcessingOutput(output_name="test", source="/opt/ml/processing/test")
        ],
        code="src/preprocessing/preprocess.py"
    )
    
    # 3. Training Step
    # Retrieve the SageMaker prebuilt XGBoost container image
    xgboost_image_uri = sagemaker.image_uris.retrieve(
        framework="xgboost",
        region=region,
        version="1.5-1"
    )
    
    # Create XGBoost Estimator for Script Mode
    xgb_estimator = Estimator(
        image_uri=xgboost_image_uri,
        entry_point="src/training/train.py",
        role=role_arn,
        instance_count=1,
        instance_type=training_instance_type,
        base_job_name="churn-training",
        sagemaker_session=sagemaker_session,
        hyperparameters={
            "max_depth": "5",
            "eta": "0.2",
            "num_round": "50"
        }
    )
    
    step_train = TrainingStep(
        name="TrainChurnModel",
        estimator=xgb_estimator,
        inputs={
            "train": sagemaker.inputs.TrainingInput(
                s3_data=step_preprocess.properties.ProcessingOutputConfig.Outputs["train"].S3Output.S3Uri,
                content_type="text/csv"
            ),
            "validation": sagemaker.inputs.TrainingInput(
                s3_data=step_preprocess.properties.ProcessingOutputConfig.Outputs["validation"].S3Output.S3Uri,
                content_type="text/csv"
            )
        }
    )
    
    # 4. Evaluation Step
    # ScriptProcessor running evaluate.py using the XGBoost image to ensure dependencies are met
    eval_processor = ScriptProcessor(
        image_uri=xgboost_image_uri,
        command=["python3"],
        role=role_arn,
        instance_type=processing_instance_type,
        instance_count=1,
        base_job_name="churn-evaluation",
        sagemaker_session=sagemaker_session
    )
    
    step_eval = ProcessingStep(
        name="EvaluateChurnModel",
        processor=eval_processor,
        inputs=[
            ProcessingInput(
                source=step_train.properties.ModelArtifacts.S3ModelArtifacts,
                destination="/opt/ml/processing/model"
            ),
            ProcessingInput(
                source=step_preprocess.properties.ProcessingOutputConfig.Outputs["test"].S3Output.S3Uri,
                destination="/opt/ml/processing/test"
            )
        ],
        outputs=[
            ProcessingOutput(output_name="evaluation", source="/opt/ml/processing/evaluation")
        ],
        code="src/evaluation/evaluate.py"
    )
    
    # 5. Model Register Step
    # Define metrics sources for model package
    model_metrics = ModelMetrics(
        model_statistics=MetricsSource(
            content_type="application/json",
            s3_uri=f"{step_eval.properties.ProcessingOutputConfig.Outputs['evaluation'].S3Output.S3Uri}/evaluation.json"
        )
    )
    
    step_register = RegisterModel(
        name="RegisterChurnModel",
        estimator=xgb_estimator,
        model_data=step_train.properties.ModelArtifacts.S3ModelArtifacts,
        content_types=["text/csv"],
        response_types=["application/json"],
        inference_instances=["ml.t2.medium", "ml.m5.large"],
        transform_instances=["ml.m5.large"],
        model_package_group_name=model_package_group_name,
        approval_status=model_approval_status,
        model_metrics=model_metrics
    )
    
    # 6. Condition Step (Deploy/Register only if new AUC >= 0.70)
    cond_gte = ConditionGreaterThanOrEqualTo(
        left=JsonGet(
            step_name=step_eval.name,
            property_file="evaluation",
            json_path="classification_metrics.auc.value"
        ),
        right=0.70
    )
    
    step_cond = ConditionStep(
        name="CheckEvaluationAUC",
        conditions=[cond_gte],
        if_steps=[step_register],
        else_steps=[] # Empty list, SNS skips via pipeline lifecycle or triggers "skipped"
    )
    
    # Create Pipeline
    pipeline = Pipeline(
        name=pipeline_name,
        parameters=[
            input_data_url,
            processing_instance_type,
            training_instance_type,
            model_approval_status
        ],
        steps=[step_preprocess, step_train, step_eval, step_cond]
    )
    
    return pipeline

if __name__ == "__main__":
    # If run standalone, output the pipeline JSON definition to standard out
    # Requires execution role ARN passed as parameter
    if len(sys.argv) < 2:
        print("Usage: python pipeline_definition.py <SAGEMAKER_ROLE_ARN> [BUCKET_NAME] [REGION]")
        sys.exit(1)
        
    role = sys.argv[1]
    bucket = sys.argv[2] if len(sys.argv) > 2 else "sagemaker-churn-pipeline-bucket"
    region_name = sys.argv[3] if len(sys.argv) > 3 else "us-east-1"
    
    print(f"Generating pipeline JSON for role: {role}, bucket: {bucket}, region: {region_name}")
    try:
        pipeline = get_pipeline(
            role_arn=role,
            default_bucket=bucket,
            region=region_name
        )
        definition = pipeline.definition()
        
        # Write definition to a file
        output_file = "pipeline_definition.json"
        with open(output_file, "w") as f:
            f.write(definition)
        print(f"Pipeline definition JSON written to {output_file}")
    except Exception as e:
        print(f"Error compiling pipeline: {str(e)}")
        sys.exit(1)
