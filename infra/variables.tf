variable "aws_region" {
  type        = string
  default     = "us-east-1"
  description = "The AWS Region to deploy resources into."
}

variable "project_name" {
  type        = string
  default     = "mlops-churn"
  description = "Name of the project used for naming resources."
}

variable "environment" {
  type        = string
  default     = "dev"
  description = "Target deployment environment (e.g. dev, prod)."
}

variable "alert_email" {
  type        = string
  default     = "alert-recipient@example.com"
  description = "Email address to receive MLOps pipeline alerts and drift notifications."
}

variable "sagemaker_instance_type" {
  type        = string
  default     = "ml.m5.large"
  description = "Instance type for SageMaker processing and training jobs."
}

variable "sagemaker_endpoint_instance_type" {
  type        = string
  default     = "ml.t2.medium"
  description = "Instance type for the real-time SageMaker inference endpoint."
}
