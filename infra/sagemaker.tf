resource "aws_sagemaker_model_package_group" "churn" {
  model_package_group_name        = "${var.project_name}-model-group"
  model_package_group_description = "Model registry group for customer churn prediction models."
}

resource "aws_sagemaker_pipeline" "churn_pipeline" {
  pipeline_name         = "${var.project_name}-pipeline"
  pipeline_display_name = "Customer Churn Prediction MLOps Pipeline"
  role_arn              = aws_iam_role.sagemaker_execution.arn

  # Minimal valid pipeline definition.
  # This allows Terraform to provision the pipeline successfully without
  # external dependencies. The python SDK script (pipeline_definition.py)
  # can be run subsequently to update/overwrite the pipeline with the full DAG steps.
  pipeline_definition = jsonencode({
    Version   = "2020-12-01"
    Metadata  = {}
    Parameters = [
      {
        Name         = "InputDataUrl"
        Type         = "String"
        DefaultValue = "s3://${aws_s3_bucket.mlops.id}/raw-data/sample_churn.csv"
      },
      {
        Name         = "ProcessingInstanceType"
        Type         = "String"
        DefaultValue = var.sagemaker_instance_type
      },
      {
        Name         = "TrainingInstanceType"
        Type         = "String"
        DefaultValue = var.sagemaker_instance_type
      },
      {
        Name         = "ModelApprovalStatus"
        Type         = "String"
        DefaultValue = "PendingManualApproval"
      }
    ]
    PipelineExperimentConfig = null
    Steps                    = []
  })

  tags = {
    Name = "${var.project_name}-pipeline"
  }
}
