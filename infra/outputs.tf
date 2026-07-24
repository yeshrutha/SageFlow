output "s3_bucket_name" {
  value       = aws_s3_bucket.mlops.id
  description = "The name of the S3 bucket created for dataset storage and pipeline artifacts."
}

output "sagemaker_role_arn" {
  value       = aws_iam_role.sagemaker_execution.arn
  description = "The IAM Role ARN for SageMaker jobs execution."
}

output "sagemaker_pipeline_name" {
  value       = aws_sagemaker_pipeline.churn_pipeline.name
  description = "The name of the SageMaker Pipeline."
}

output "sagemaker_model_package_group_name" {
  value       = aws_sagemaker_model_package_group.churn.model_package_group_name
  description = "The name of the SageMaker Model Registry Package Group."
}

output "validation_lambda_arn" {
  value       = aws_lambda_function.validate_data.arn
  description = "The ARN of the Data Ingestion Validation Lambda."
}

output "api_gateway_invoke_url" {
  value       = "${aws_api_gateway_stage.prod.invoke_url}/predict"
  description = "The HTTPS URL to invoke for real-time predictions."
}

output "sns_topic_arn" {
  value       = aws_sns_topic.mlops_alerts.arn
  description = "The ARN of the SNS alert topic."
}
