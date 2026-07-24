import os
import json
import logging
import boto3

logger = logging.getLogger()
logger.setLevel(logging.INFO)

# Hardcoded feature list in the exact order they are generated during training
# This enables the Lambda function to run on the standard Python runtime
# WITHOUT needing heavy dependencies like pandas, numpy, or scikit-learn.
FEATURE_ORDER = [
    "SeniorCitizen",
    "tenure",
    "MonthlyCharges",
    "TotalCharges",
    "gender_Male",
    "Partner_Yes",
    "Dependents_Yes",
    "PhoneService_Yes",
    "MultipleLines_No phone service",
    "MultipleLines_Yes",
    "InternetService_Fiber optic",
    "InternetService_No",
    "OnlineSecurity_No internet service",
    "OnlineSecurity_Yes",
    "OnlineBackup_No internet service",
    "OnlineBackup_Yes",
    "DeviceProtection_No internet service",
    "DeviceProtection_Yes",
    "TechSupport_No internet service",
    "TechSupport_Yes",
    "StreamingTV_No internet service",
    "StreamingTV_Yes",
    "StreamingMovies_No internet service",
    "StreamingMovies_Yes",
    "Contract_One year",
    "Contract_Two year",
    "PaperlessBilling_Yes",
    "PaymentMethod_Credit card (automatic)",
    "PaymentMethod_Electronic check",
    "PaymentMethod_Mailed check"
]

def map_input_to_features(data):
    """
    Transforms the raw incoming JSON object into the 30-dimensional feature list.
    """
    features = {}

    # 1. Numerical features (default to 0.0 if missing)
    features["SeniorCitizen"] = float(data.get("SeniorCitizen", 0))
    features["tenure"] = float(data.get("tenure", 0))
    features["MonthlyCharges"] = float(data.get("MonthlyCharges", 0.0))
    features["TotalCharges"] = float(data.get("TotalCharges", 0.0))

    # 2. Categorical features mapped to dummy variables
    gender = data.get("gender", "")
    features["gender_Male"] = 1.0 if gender == "Male" else 0.0

    partner = data.get("Partner", "")
    features["Partner_Yes"] = 1.0 if partner == "Yes" else 0.0

    dependents = data.get("Dependents", "")
    features["Dependents_Yes"] = 1.0 if dependents == "Yes" else 0.0

    phone_service = data.get("PhoneService", "")
    features["PhoneService_Yes"] = 1.0 if phone_service == "Yes" else 0.0

    multiple_lines = data.get("MultipleLines", "")
    features["MultipleLines_No phone service"] = 1.0 if multiple_lines == "No phone service" else 0.0
    features["MultipleLines_Yes"] = 1.0 if multiple_lines == "Yes" else 0.0

    internet_service = data.get("InternetService", "")
    features["InternetService_Fiber optic"] = 1.0 if internet_service == "Fiber optic" else 0.0
    features["InternetService_No"] = 1.0 if internet_service == "No" else 0.0

    online_security = data.get("OnlineSecurity", "")
    features["OnlineSecurity_No internet service"] = 1.0 if online_security == "No internet service" else 0.0
    features["OnlineSecurity_Yes"] = 1.0 if online_security == "Yes" else 0.0

    online_backup = data.get("OnlineBackup", "")
    features["OnlineBackup_No internet service"] = 1.0 if online_backup == "No internet service" else 0.0
    features["OnlineBackup_Yes"] = 1.0 if online_backup == "Yes" else 0.0

    device_protection = data.get("DeviceProtection", "")
    features["DeviceProtection_No internet service"] = 1.0 if device_protection == "No internet service" else 0.0
    features["DeviceProtection_Yes"] = 1.0 if device_protection == "Yes" else 0.0

    tech_support = data.get("TechSupport", "")
    features["TechSupport_No internet service"] = 1.0 if tech_support == "No internet service" else 0.0
    features["TechSupport_Yes"] = 1.0 if tech_support == "Yes" else 0.0

    streaming_tv = data.get("StreamingTV", "")
    features["StreamingTV_No internet service"] = 1.0 if streaming_tv == "No internet service" else 0.0
    features["StreamingTV_Yes"] = 1.0 if streaming_tv == "Yes" else 0.0

    streaming_movies = data.get("StreamingMovies", "")
    features["StreamingMovies_No internet service"] = 1.0 if streaming_movies == "No internet service" else 0.0
    features["StreamingMovies_Yes"] = 1.0 if streaming_movies == "Yes" else 0.0

    contract = data.get("Contract", "")
    features["Contract_One year"] = 1.0 if contract == "One year" else 0.0
    features["Contract_Two year"] = 1.0 if contract == "Two year" else 0.0

    paperless_billing = data.get("PaperlessBilling", "")
    features["PaperlessBilling_Yes"] = 1.0 if paperless_billing == "Yes" else 0.0

    payment_method = data.get("PaymentMethod", "")
    features["PaymentMethod_Credit card (automatic)"] = 1.0 if payment_method == "Credit card (automatic)" else 0.0
    features["PaymentMethod_Electronic check"] = 1.0 if payment_method == "Electronic check" else 0.0
    features["PaymentMethod_Mailed check"] = 1.0 if payment_method == "Mailed check" else 0.0

    # Build feature vector in exact order
    feature_vector = [features[col] for col in FEATURE_ORDER]
    return feature_vector

def lambda_handler(event, context):
    """
    HTTP entrypoint from API Gateway. Receives POST request body,
    invokes SageMaker Endpoint, and returns the response.
    """
    logger.info(f"Received event: {json.dumps(event)}")
    
    endpoint_name = os.environ.get("SAGEMAKER_ENDPOINT_NAME")
    if not endpoint_name:
        return {
            "statusCode": 500,
            "body": json.dumps({"error": "SAGEMAKER_ENDPOINT_NAME environment variable not configured."})
        }
        
    try:
        # Extract body from event
        body_str = event.get("body", "{}")
        if not body_str:
            body_str = "{}"
        data = json.loads(body_str)
        
        # Check if batch or single prediction
        if isinstance(data, list):
            # Batch prediction
            csv_lines = []
            for record in data:
                features = map_input_to_features(record)
                csv_lines.append(",".join(map(str, features)))
            payload = "\n".join(csv_lines)
        else:
            # Single prediction
            features = map_input_to_features(data)
            payload = ",".join(map(str, features))

        logger.info(f"Sending payload to SageMaker endpoint '{endpoint_name}': {payload}")

        # Invoke SageMaker Endpoint
        sagemaker_runtime = boto3.client("sagemaker-runtime")
        response = sagemaker_runtime.invoke_endpoint(
            EndpointName=endpoint_name,
            ContentType="text/csv",
            Body=payload
        )

        # Parse response
        result_str = response["Body"].read().decode("utf-8")
        logger.info(f"Raw response from SageMaker: {result_str}")

        # XGBoost output is probability string, e.g., '0.24523\n' or comma-separated list
        probabilities = [float(val.strip()) for val in result_str.split(",") if val.strip()]
        
        results = []
        for prob in probabilities:
            prediction = "Yes" if prob >= 0.5 else "No"
            results.append({
                "churn_probability": prob,
                "churn_prediction": prediction
            })
            
        # Return single object if input was single, else return array
        response_body = results[0] if not isinstance(data, list) else results

        return {
            "statusCode": 200,
            "headers": {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*"
            },
            "body": json.dumps(response_body)
        }

    except Exception as e:
        error_msg = f"Error performing prediction: {str(e)}"
        logger.error(error_msg)
        return {
            "statusCode": 500,
            "headers": {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*"
            },
            "body": json.dumps({"error": error_msg})
        }
