resource "aws_s3_bucket" "mlops" {
  bucket        = "${var.project_name}-data-bucket-${random_id.suffix.hex}"
  force_destroy = true # Allows easy cleanup of model artifacts/datasets during destroy
}

resource "aws_s3_bucket_public_access_block" "mlops_block" {
  bucket = aws_s3_bucket.mlops.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# Create folder placeholders inside S3 bucket (optional but helpful for visualization)
resource "aws_s3_object" "raw_data_folder" {
  bucket = aws_s3_bucket.mlops.id
  key    = "raw-data/"
}

resource "aws_s3_object" "processed_data_folder" {
  bucket = aws_s3_bucket.mlops.id
  key    = "processed-data/"
}

resource "aws_s3_object" "model_artifacts_folder" {
  bucket = aws_s3_bucket.mlops.id
  key    = "model-artifacts/"
}

resource "aws_s3_object" "metrics_folder" {
  bucket = aws_s3_bucket.mlops.id
  key    = "metrics/"
}
