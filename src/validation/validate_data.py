import os
import csv
import json
import logging
import boto3

logger = logging.getLogger()
logger.setLevel(logging.INFO)

# Define expected columns
REQUIRED_COLUMNS = [
    "customerID", "gender", "SeniorCitizen", "Partner", "Dependents", 
    "tenure", "PhoneService", "MultipleLines", "InternetService", 
    "OnlineSecurity", "OnlineBackup", "DeviceProtection", "TechSupport", 
    "StreamingTV", "StreamingMovies", "Contract", "PaperlessBilling", 
    "PaymentMethod", "MonthlyCharges", "TotalCharges", "Churn"
]

CRITICAL_COLUMNS = ["tenure", "MonthlyCharges", "TotalCharges", "Churn"]

def validate_csv(file_path):
    """
    Validates the CSV file for schema correctness, minimum size, and null percentage.
    Uses Python's built-in csv module to remain lightweight (no Pandas dependency).
    Returns: (bool, str) - Success status and detail message.
    """
    try:
        with open(file_path, mode="r", encoding="utf-8-sig") as f:
            # DictReader parses the header row automatically
            reader = csv.DictReader(f)
            fieldnames = reader.fieldnames
            
            if not fieldnames:
                return False, "Validation failed: CSV file is empty or has no header."
                
            # 1. Schema check
            missing_cols = [col for col in REQUIRED_COLUMNS if col not in fieldnames]
            if missing_cols:
                return False, f"Schema check failed: missing required columns: {missing_cols}"
            
            # Read all rows into memory (safe since the dataset is small)
            rows = list(reader)
            row_count = len(rows)
            
            # 2. Row count sanity check
            if row_count < 10:
                return False, f"Row count check failed: found {row_count} rows, minimum required is 10."
            
            # Initialize null counters
            null_counts = {col: 0 for col in CRITICAL_COLUMNS}
            
            # 3. Null percentage check
            for row in rows:
                for col in CRITICAL_COLUMNS:
                    val = row.get(col)
                    # Check for empty values, spaces, or standard null strings
                    if val is None or val.strip() == "" or val.strip().lower() in ["nan", "null"]:
                        null_counts[col] += 1
            
            for col in CRITICAL_COLUMNS:
                null_percentage = null_counts[col] / row_count
                if null_percentage > 0.10:
                    return False, f"Null threshold check failed: column '{col}' has {null_percentage*100:.2f}% nulls (max allowed 10%)."
                    
            return True, f"Data validation passed. Validated {row_count} rows successfully."
            
    except Exception as e:
        return False, f"Parsing error during validation: {str(e)}"

def lambda_handler(event, context):
    """
    AWS Lambda entrypoint triggered by S3 ObjectCreated events.
    """
    s3_client = boto3.client("s3")
    sagemaker_client = boto3.client("sagemaker")
    sns_client = boto3.client("sns")

    pipeline_name = os.environ.get("SAGEMAKER_PIPELINE_NAME")
    sns_topic_arn = os.environ.get("SNS_TOPIC_ARN")

    try:
        # Get S3 bucket and object key from event
        bucket = event["Records"][0]["s3"]["bucket"]["name"]
        key = event["Records"][0]["s3"]["object"]["key"]
        
        logger.info(f"Triggered for bucket: {bucket}, key: {key}")

        # Download file to local Lambda storage (/tmp)
        local_path = f"/tmp/{os.path.basename(key)}"
        s3_client.download_file(bucket, key, local_path)

        # Validate
        is_valid, msg = validate_csv(local_path)
        logger.info(f"Validation outcome: {is_valid} - {msg}")

        # Clean up local file immediately
        if os.path.exists(local_path):
            os.remove(local_path)

        if not is_valid:
            # Trigger SNS notification for validation failure
            if sns_topic_arn:
                sns_client.publish(
                    TopicArn=sns_topic_arn,
                    Subject="MLOps Ingestion Alert: Data Validation Failed",
                    Message=f"Validation failed for file s3://{bucket}/{key}.\nReason: {msg}"
                )
            return {
                "statusCode": 400,
                "body": json.dumps({"status": "Failed", "message": msg})
            }

        # Trigger SageMaker pipeline
        if pipeline_name:
            response = sagemaker_client.start_pipeline_execution(
                PipelineName=pipeline_name,
                PipelineExecutionDisplayName=f"auto-trigger-{os.path.basename(key).replace('.', '_')}",
                PipelineParameters=[
                    {
                        "Name": "InputDataUrl",
                        "Value": f"s3://{bucket}/{key}"
                    }
                ]
            )
            execution_arn = response["PipelineExecutionArn"]
            logger.info(f"SageMaker Pipeline triggered: {execution_arn}")
            return {
                "statusCode": 200,
                "body": json.dumps({"status": "Success", "pipelineExecutionArn": execution_arn})
            }
        else:
            return {
                "statusCode": 200,
                "body": json.dumps({"status": "Success", "message": "Validation passed, but no pipeline name configured to trigger."})
            }

    except Exception as e:
        error_msg = f"Error processing file validation: {str(e)}"
        logger.error(error_msg)
        if sns_topic_arn:
            try:
                sns_client.publish(
                    TopicArn=sns_topic_arn,
                    Subject="MLOps Ingestion Error: Lambda Exception",
                    Message=error_msg
                )
            except Exception as sns_err:
                logger.error(f"Failed to send SNS alert: {str(sns_err)}")
        return {
            "statusCode": 500,
            "body": json.dumps({"status": "Error", "message": error_msg})
        }
