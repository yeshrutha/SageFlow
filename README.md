# Automated MLOps Pipeline on AWS

An end-to-end automated MLOps pipeline on AWS for **Customer Churn Prediction**. The pipeline takes raw data uploads, validates schema/quality, triggers a SageMaker Pipeline to preprocess, train, and evaluate a model, and auto-deploys/updates a real-time SageMaker endpoint behind API Gateway when a model is approved.

## Table of Contents
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Setup & Deployment Guide](#setup--deployment-guide)
  - [1. Infrastructure Provisioning](#1-infrastructure-provisioning)
  - [2. Compile & Register SageMaker Pipeline](#2-compile--register-sagemaker-pipeline)
  - [3. Triggering Ingestion & Validation](#3-triggering-ingestion--validation)
  - [4. Model Approval & Event-Driven Deployment](#4-model-approval--event-driven-deployment)
  - [5. Exposing & Testing the Prediction REST API](#5-exposing--testing-the-prediction-rest-api)
- [Monitoring & Alerting](#monitoring--alerting)
- [Estimated Cost & Scope Notes](#estimated-cost--scope-notes)
- [Teardown & Clean Up](#teardown--clean-up)

---

## Architecture

```mermaid
flowchart TD
    subgraph Ingestion & Validation
        A[New Churn CSV Upload] -->|S3 Event| B(S3 Buckets: raw-data/)
        B -->|S3 ObjectCreated| C[Lambda: validate_data]
        C -->|Failed| D[SNS: Validation Fail Alert]
        C -->|Passed| E[SageMaker Pipeline Execution]
    end

    subgraph SageMaker Pipeline DAG
        E --> F[Step 1: preprocess.py - SKLearn Processing]
        F -->|train/val splits| G[Step 2: train.py - XGBoost Training]
        F -->|test split| H[Step 3: evaluate.py - Model Evaluation]
        G -->|model.tar.gz| H
        H -->|metrics.json| I{Condition Step: AUC >= 0.70}
        I -->|Yes| J[Step 4: Register Model in Registry]
        I -->|No| K[Pipeline Ends - SNS deployment skipped]
    end

    subgraph Event-Driven Deployment
        J -->|Model Status: Approved| L[EventBridge Rule]
        L --> M[Lambda: deploy_model]
        M -->|Creates/Updates| N[SageMaker Real-Time Endpoint]
    end

    subgraph Inference API
        O[Client POST request] --> P[API Gateway: /predict]
        P --> Q[Lambda: inference_handler]
        Q -->|invokes| N
        N -->|returns prediction| Q
        Q -->|returns JSON response| O
    end

    subgraph Observability
        N -->|metrics| R[CloudWatch Alarms]
        R -->|Drift/Latency/Errors| S[SNS Email Alert]
        R -->|metrics data| T[Grafana Dashboard]
    end
```

---

## Project Structure

```
mlops-pipeline-aws/
├── README.md                      # Comprehensive guide
├── requirements.txt               # Python package dependencies
├── data/
│   └── sample_churn.csv           # Synthetic dataset (100 rows) for local testing
├── infra/                         # Infrastructure-as-Code (Terraform)
│   ├── main.tf                    # Provider configuration
│   ├── variables.tf               # Configurable variables
│   ├── s3.tf                      # S3 data buckets
│   ├── iam.tf                     # IAM Roles (SageMaker, Lambda, API Gateway)
│   ├── lambda.tf                  # Lambda Functions, S3/EventBridge Triggers
│   ├── sagemaker.tf               # SageMaker Registry & Pipeline definition
│   ├── api_gateway.tf             # REST API Gateway & integration
│   ├── monitoring.tf              # CloudWatch alarms & SNS topics
│   └── outputs.tf                 # Output endpoints, bucket names, role ARNs
├── src/                           # Execution Python Source code
│   ├── validation/
│   │   └── validate_data.py       # Data Schema/null checks (Lambda entrypoint)
│   ├── preprocessing/
│   │   └── preprocess.py          # Data cleaning & encoding (SageMaker step)
│   ├── training/
│   │   └── train.py               # Model training script (SageMaker step)
│   ├── evaluation/
│   │   └── evaluate.py            # Model scoring & metric generation (SageMaker step)
│   ├── deployment/
│   │   └── deploy_model.py        # Endpoint Creator/Updater (Lambda entrypoint)
│   └── inference/
│       └── inference_handler.py   # REST API payload parser & proxy (Lambda entrypoint)
├── pipeline/
│   ├── pipeline_definition.py     # Python script to compile/register SM Pipeline
│   └── trigger_pipeline_execution.py # Script to manually kick off pipeline runs
├── monitoring/
│   └── grafana_dashboard.json     # Exported Grafana panel dashboard JSON
└── tests/                         # Local PyTest suite
    ├── test_validate_data.py
    ├── test_preprocess.py
    └── test_train.py
```

---

## Prerequisites

To deploy and test this pipeline, you need the following tools:
1. **AWS CLI** configured with administrator/programmatic access.
2. **Terraform CLI** (v1.0.0 or higher) for provisioning infrastructure.
3. **Python 3.10** with project dependencies installed.

To install dependencies locally:
```powershell
python -m pip install -r requirements.txt
```

To run local unit tests:
```powershell
python -m pytest tests/
```

---

## Setup & Deployment Guide

### 1. Infrastructure Provisioning

First, initialize and apply the Terraform configuration. This provisions the core S3 buckets, IAM roles, AWS Lambdas, EventBridge rules, API Gateway REST endpoint, SNS topics, and the initial skeleton of the SageMaker Pipeline.

```powershell
cd infra
terraform init
terraform plan
terraform apply -auto-approve
```

Note the output values returned by Terraform:
* `s3_bucket_name`
* `sagemaker_role_arn`
* `sagemaker_pipeline_name`
* `api_gateway_invoke_url`

---

### 2. Compile & Register SageMaker Pipeline

Run the pipeline compiler script using the SageMaker Python SDK to register the actual step dependencies (Preprocessing -> Training -> Evaluation -> Condition -> Register) with SageMaker:

```powershell
# From the project root directory
python pipeline/pipeline_definition.py <SAGEMAKER_ROLE_ARN> <S3_BUCKET_NAME> <AWS_REGION>
```

This generates `pipeline_definition.json`. You can register/update this definition in AWS using the AWS CLI:

```powershell
aws sagemaker update-pipeline `
  --pipeline-name "mlops-churn-pipeline" `
  --pipeline-definition-s3-location "s3://<S3_BUCKET_NAME>/pipeline/pipeline_definition.json" `
  --role-arn "<SAGEMAKER_ROLE_ARN>"
```
*(Alternatively, copy `pipeline_definition.json` to S3 first: `aws s3 cp pipeline_definition.json s3://<S3_BUCKET_NAME>/pipeline/pipeline_definition.json`)*

---

### 3. Triggering Ingestion & Validation

Upload a dataset to the raw-data path in your S3 bucket. This triggers the data validation Lambda:

```powershell
aws s3 cp data/sample_churn.csv s3://<S3_BUCKET_NAME>/raw-data/sample_churn.csv
```

**What Happens next?**
1. S3 triggers the `mlops-churn-validate-data` Lambda.
2. The Lambda checks if columns are intact, if rows >= 10, and if null values are <= 10%.
3. If it passes, it triggers the SageMaker Pipeline. You can monitor the pipeline runs inside **SageMaker Studio** or using the CLI:
   ```powershell
   aws sagemaker list-pipeline-executions --pipeline-name "mlops-churn-pipeline"
   ```
4. If validation fails, it stops and publishes an alert to the SNS Topic (which sends an email alert).

---

### 4. Model Approval & Event-Driven Deployment

Once the SageMaker pipeline finishes:
1. It compares the model's ROC-AUC on the test set against the threshold (0.70).
2. If `AUC >= 0.70`, the model is registered in the Model Registry with status `PendingManualApproval`.
3. To deploy the model, navigate to **SageMaker Model Registry** in the AWS console, find the version, and change its status to **Approved**.
4. Upon approval, an EventBridge rule intercepts the change and triggers the `mlops-churn-deploy-model` Lambda.
5. The Lambda automatically packages the SageMaker model and creates/updates a zero-downtime SageMaker endpoint named `mlops-churn-endpoint`.

---

### 5. Exposing & Testing the Prediction REST API

Once the endpoint is `InService`, test the REST API. You can send a payload using `curl` or PowerShell to the API Gateway URL:

```powershell
Invoke-RestMethod -Uri "<API_GATEWAY_INVOKE_URL>" -Method Post -ContentType "application/json" -Body '{
  "gender": "Female",
  "SeniorCitizen": 0,
  "Partner": "Yes",
  "Dependents": "No",
  "tenure": 1,
  "PhoneService": "No",
  "MultipleLines": "No phone service",
  "InternetService": "DSL",
  "OnlineSecurity": "No",
  "OnlineBackup": "Yes",
  "DeviceProtection": "No",
  "TechSupport": "No",
  "StreamingTV": "No",
  "StreamingMovies": "No",
  "Contract": "Month-to-month",
  "PaperlessBilling": "Yes",
  "PaymentMethod": "Electronic check",
  "MonthlyCharges": 29.85,
  "TotalCharges": 29.85
}'
```

**Expected Response**:
```json
{
  "churn_probability": 0.24523,
  "churn_prediction": "No"
}
```

---

## Monitoring & Alerting

* **SNS Alarms**: Alarms trigger email notifications for:
  - Data Validation Failures.
  - Runtime exceptions inside execution Lambdas.
  - SageMaker Endpoint HTTP 5XX Errors.
  - Endpoint average latency exceeding 1000ms.
  - Model Monitor drift violations.
* **Grafana Dashboard**: Import `monitoring/grafana_dashboard.json` into Amazon Managed Grafana. Connect your Grafana workspace to CloudWatch as the data source to see live panels for latency, error rates, invocation counts, and drift violations.

---

## Estimated Cost & Scope Notes

The resource pricing relies on the smallest viable instance types to fit within the free tier or lower bounds:

| AWS Service | Resource / Instance | Cost Mode | Estimated Monthly Cost (Dev usage) |
| --- | --- | --- | --- |
| **SageMaker Processing** | ml.m5.large | $0.115 / hour | ~$0.23 (assuming 2 runs/month) |
| **SageMaker Training** | ml.m5.large | $0.115 / hour | ~$0.23 (assuming 2 runs/month) |
| **SageMaker Endpoint** | ml.t2.medium | $0.056 / hour | **~$40.32** (running continuously 24/7) |
| **AWS Lambda** | 128MB Memory | Pay-per-invocation | $0.00 (well within Free Tier) |
| **API Gateway** | REST API | Pay-per-million calls | $0.00 (well within Free Tier) |
| **S3, CloudWatch** | Storage/Metrics | Pay-per-GB / Metric | <$1.00 |
| **Total Estimate** | | | **~$42.00 / month** |

> [!WARNING]
> SageMaker real-time endpoints charge hourly regardless of whether they are serving traffic. To avoid unexpected charges, execute the cleanup instructions below when you are not actively demoing the application.

---

## Teardown & Clean Up

To delete all provisioned resources:

1. Delete the active SageMaker Endpoint & Config (since they are created dynamically by the Lambda and are not tracked directly in Terraform's state file):
   ```powershell
   aws sagemaker delete-endpoint --endpoint-name "mlops-churn-endpoint"
   aws sagemaker delete-endpoint-config --endpoint-config-name "mlops-churn-endpoint-config-v1" # Repeat for other config versions
   aws sagemaker delete-model --model-name "churn-model-v1"
   ```
2. Run Terraform destroy:
   ```powershell
   cd infra
   terraform destroy -auto-approve
   ```
3. Empty any leftover assets or artifacts from S3.
