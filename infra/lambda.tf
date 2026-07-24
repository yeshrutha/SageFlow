# 1. Package Lambda function codes
data "archive_file" "validate_zip" {
  type        = "zip"
  source_file = "${path.module}/../src/validation/validate_data.py"
  output_path = "${path.module}/validate_data.zip"
}

data "archive_file" "inference_zip" {
  type        = "zip"
  source_file = "${path.module}/../src/inference/inference_handler.py"
  output_path = "${path.module}/inference_handler.zip"
}

data "archive_file" "deploy_zip" {
  type        = "zip"
  source_file = "${path.module}/../src/deployment/deploy_model.py"
  output_path = "${path.module}/deploy_model.zip"
}

# 2. Deploy Validation Lambda
resource "aws_lambda_function" "validate_data" {
  filename         = data.archive_file.validate_zip.output_path
  source_code_hash = data.archive_file.validate_zip.output_base64sha256
  function_name    = "${var.project_name}-validate-data"
  role             = aws_iam_role.lambda_execution.arn
  handler          = "validate_data.lambda_handler"
  runtime          = "python3.10"
  timeout          = 60
  memory_size      = 256

  environment {
    variables = {
      SAGEMAKER_PIPELINE_NAME = aws_sagemaker_pipeline.churn_pipeline.name
      SNS_TOPIC_ARN           = aws_sns_topic.mlops_alerts.arn
    }
  }

  depends_on = [
    aws_iam_role_policy_attachment.lambda_policy_attach
  ]
}

# 3. Deploy Inference Lambda
resource "aws_lambda_function" "inference_handler" {
  filename         = data.archive_file.inference_zip.output_path
  source_code_hash = data.archive_file.inference_zip.output_base64sha256
  function_name    = "${var.project_name}-inference-handler"
  role             = aws_iam_role.lambda_execution.arn
  handler          = "inference_handler.lambda_handler"
  runtime          = "python3.10"
  timeout          = 30
  memory_size      = 256

  environment {
    variables = {
      SAGEMAKER_ENDPOINT_NAME = "${var.project_name}-endpoint"
    }
  }

  depends_on = [
    aws_iam_role_policy_attachment.lambda_policy_attach
  ]
}

# 4. Deploy Model Deployer Lambda (triggered by EventBridge on model approval)
resource "aws_lambda_function" "deploy_model" {
  filename         = data.archive_file.deploy_zip.output_path
  source_code_hash = data.archive_file.deploy_zip.output_base64sha256
  function_name    = "${var.project_name}-deploy-model"
  role             = aws_iam_role.lambda_execution.arn
  handler          = "deploy_model.lambda_handler"
  runtime          = "python3.10"
  timeout          = 300 # Deploying/updating endpoint can take a few minutes
  memory_size      = 256

  environment {
    variables = {
      SAGEMAKER_ROLE_ARN      = aws_iam_role.sagemaker_execution.arn
      SAGEMAKER_ENDPOINT_NAME = "${var.project_name}-endpoint"
      ENDPOINT_INSTANCE_TYPE  = var.sagemaker_endpoint_instance_type
    }
  }

  depends_on = [
    aws_iam_role_policy_attachment.lambda_policy_attach
  ]
}

# 5. Grant permission for S3 bucket to trigger the Validation Lambda
resource "aws_lambda_permission" "allow_s3_trigger" {
  statement_id  = "AllowExecutionFromS3Bucket"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.validate_data.function_name
  principal     = "s3.amazonaws.com"
  source_arn    = aws_s3_bucket.mlops.arn
}

# 6. Configure S3 Event Notification to trigger Validation Lambda
resource "aws_s3_bucket_notification" "s3_trigger" {
  bucket = aws_s3_bucket.mlops.id

  lambda_function {
    lambda_function_arn = aws_lambda_function.validate_data.arn
    events              = ["s3:ObjectCreated:*"]
    filter_prefix       = "raw-data/"
    filter_suffix       = ".csv"
  }

  depends_on = [
    aws_lambda_permission.allow_s3_trigger
  ]
}

# 7. EventBridge Rule: Trigger deployment when a model is approved
resource "aws_cloudwatch_event_rule" "model_approved" {
  name        = "${var.project_name}-model-approved"
  description = "Triggered when a SageMaker model package state is changed to Approved."

  event_pattern = jsonencode({
    source      = ["aws.sagemaker"]
    detail-type = ["SageMaker Model Package State Change"]
    detail = {
      ModelPackageGroupName = [aws_sagemaker_model_package_group.churn.model_package_group_name]
      ModelApprovalStatus   = ["Approved"]
    }
  })
}

resource "aws_cloudwatch_event_target" "trigger_lambda" {
  rule      = aws_cloudwatch_event_rule.model_approved.name
  target_id = "TriggerDeployModelLambda"
  arn       = aws_lambda_function.deploy_model.arn
}

# 8. Grant permission for EventBridge to invoke the Deploy Model Lambda
resource "aws_lambda_permission" "allow_eventbridge_trigger" {
  statement_id  = "AllowExecutionFromEventBridge"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.deploy_model.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.model_approved.arn
}
