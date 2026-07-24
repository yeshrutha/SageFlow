import os
import json
import logging
import boto3

logger = logging.getLogger()
logger.setLevel(logging.INFO)

def lambda_handler(event, context):
    """
    AWS Lambda function triggered by EventBridge when a SageMaker Model Package
    state changes to 'Approved'. It creates or updates the SageMaker real-time endpoint.
    """
    logger.info(f"Received event: {json.dumps(event)}")
    
    sagemaker_client = boto3.client("sagemaker")
    
    # Extract details from the EventBridge event
    detail = event.get("detail", {})
    model_package_arn = detail.get("ModelPackageArn")
    approval_status = detail.get("ModelApprovalStatus")
    model_package_group = detail.get("ModelPackageGroupName")
    
    # Retrieve environment configurations
    role_arn = os.environ.get("SAGEMAKER_ROLE_ARN")
    endpoint_name = os.environ.get("SAGEMAKER_ENDPOINT_NAME")
    instance_type = os.environ.get("ENDPOINT_INSTANCE_TYPE", "ml.t2.medium")
    
    if not role_arn or not endpoint_name:
        logger.error("Required environment variables SAGEMAKER_ROLE_ARN or SAGEMAKER_ENDPOINT_NAME are missing.")
        return {
            "statusCode": 500,
            "body": "Missing configuration environment variables."
        }

    # Only deploy if the model is approved
    if approval_status != "Approved":
        logger.info(f"Model package status is '{approval_status}'. Skipping deployment.")
        return {
            "statusCode": 200,
            "body": f"Deployment skipped. Approval status is: {approval_status}"
        }

    # Extract version number from package ARN
    version = model_package_arn.split("/")[-1]
    model_name = f"churn-model-v{version}"
    endpoint_config_name = f"churn-endpoint-config-v{version}"

    try:
        # 1. Create SageMaker Model pointing to the Model Package ARN
        logger.info(f"Creating SageMaker Model: {model_name}")
        sagemaker_client.create_model(
            ModelName=model_name,
            PrimaryContainer={
                "ModelPackageName": model_package_arn
            },
            ExecutionRoleArn=role_arn
        )
        
        # 2. Create SageMaker Endpoint Configuration
        logger.info(f"Creating SageMaker Endpoint Config: {endpoint_config_name}")
        sagemaker_client.create_endpoint_config(
            EndpointConfigName=endpoint_config_name,
            ProductionVariants=[
                {
                    "VariantName": "AllTraffic",
                    "ModelName": model_name,
                    "InitialInstanceCount": 1,
                    "InstanceType": instance_type,
                    "InitialVariantWeight": 1.0
                }
            ]
        )

        # 3. Check if Endpoint already exists
        endpoint_exists = False
        try:
            sagemaker_client.describe_endpoint(EndpointName=endpoint_name)
            endpoint_exists = True
        except Exception:
            pass

        # 4. Create or Update Endpoint
        if endpoint_exists:
            logger.info(f"Updating existing SageMaker Endpoint '{endpoint_name}' with new config '{endpoint_config_name}'")
            sagemaker_client.update_endpoint(
                EndpointName=endpoint_name,
                EndpointConfigName=endpoint_config_name
            )
            action = "Updated"
        else:
            logger.info(f"Creating new SageMaker Endpoint '{endpoint_name}' with config '{endpoint_config_name}'")
            sagemaker_client.create_endpoint(
                EndpointName=endpoint_name,
                EndpointConfigName=endpoint_config_name
            )
            action = "Created"

        logger.info(f"Endpoint {action} successfully.")
        return {
            "statusCode": 200,
            "body": json.dumps({
                "status": "Success",
                "action": action,
                "endpointName": endpoint_name,
                "modelName": model_name
            })
        }

    except Exception as e:
        logger.error(f"Failed to deploy/update model to endpoint: {str(e)}")
        # Attempt to delete the created resources if endpoint creation failed
        return {
            "statusCode": 500,
            "body": json.dumps({"status": "Failed", "error": str(e)})
        }
