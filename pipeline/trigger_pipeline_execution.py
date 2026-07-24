import os
import sys
import boto3

def trigger_pipeline(pipeline_name, input_data_s3_uri):
    """
    Triggers a run of the SageMaker Pipeline using boto3.
    """
    sagemaker_client = boto3.client("sagemaker")
    
    print(f"Triggering pipeline execution for: {pipeline_name}")
    print(f"Using input dataset: {input_data_s3_uri}")
    
    try:
        response = sagemaker_client.start_pipeline_execution(
            PipelineName=pipeline_name,
            PipelineExecutionDisplayName=f"manual-trigger-{int(boto3.Session().get_credentials().method is not None)}",
            PipelineParameters=[
                {
                    "Name": "InputDataUrl",
                    "Value": input_data_s3_uri
                }
            ]
        )
        execution_arn = response["PipelineExecutionArn"]
        print(f"Successfully triggered pipeline execution. ARN: {execution_arn}")
        return execution_arn
    except Exception as e:
        print(f"Error triggering pipeline: {str(e)}")
        sys.exit(1)

if __name__ == "__main__":
    # Load configuration from environment variables or args
    pipeline = os.environ.get("SAGEMAKER_PIPELINE_NAME")
    bucket = os.environ.get("S3_BUCKET_NAME")
    
    if not pipeline or not bucket:
        print("Error: SAGEMAKER_PIPELINE_NAME and S3_BUCKET_NAME environment variables must be set.")
        sys.exit(1)
        
    s3_uri = f"s3://{bucket}/raw-data/sample_churn.csv"
    trigger_pipeline(pipeline, s3_uri)
