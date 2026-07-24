import os
import json
import tarfile
import logging
import pandas as pd
import numpy as np
import xgboost as xgb
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, roc_auc_score

logger = logging.getLogger()
logger.setLevel(logging.INFO)

def main():
    print("Starting evaluation script...")
    
    # Paths in SageMaker Processing
    model_tar_path = "/opt/ml/processing/model/model.tar.gz"
    test_path = "/opt/ml/processing/test/test.csv"
    output_dir = "/opt/ml/processing/evaluation"
    
    # For local test environments, fall back to current directory / data paths
    if not os.path.exists(model_tar_path):
        print("Model tarball not found at default SageMaker path. Checking current directory.")
        model_tar_path = "model.tar.gz"
    
    if not os.path.exists(test_path):
        print("Test file not found at default SageMaker path. Checking current directory.")
        test_path = "test.csv"
        
    # Extract model if packaged in tar.gz
    if os.path.exists(model_tar_path):
        print(f"Extracting model from: {model_tar_path}")
        with tarfile.open(model_tar_path) as tar:
            tar.extractall(path=".")
        model_file = "model.json"
    else:
        # Check if model.json exists directly (e.g. from local tests)
        model_file = "model.json" if os.path.exists("model.json") else None
        
    if not model_file or not os.path.exists(model_file):
        raise FileNotFoundError("Could not find model.json or model.tar.gz to evaluate.")
        
    # Load model
    print(f"Loading model from: {model_file}")
    bst = xgb.Booster()
    bst.load_model(model_file)
    
    # Load test data
    print(f"Loading test dataset from: {test_path}")
    test_df = pd.read_csv(test_path)
    
    # First column is the target
    y_test = test_df.iloc[:, 0]
    X_test = test_df.iloc[:, 1:]
    
    print(f"Test features shape: {X_test.shape}")
    
    # Make predictions
    dtest = xgb.DMatrix(X_test)
    y_probs = bst.predict(dtest)
    y_preds = (y_probs >= 0.5).astype(int)
    
    # Calculate metrics
    accuracy = accuracy_score(y_test, y_preds)
    precision = precision_score(y_test, y_preds, zero_division=0)
    recall = recall_score(y_test, y_preds, zero_division=0)
    f1 = f1_score(y_test, y_preds, zero_division=0)
    
    try:
        auc = roc_auc_score(y_test, y_probs)
    except ValueError:
        auc = 0.5  # Fallback if only one class exists in test set
        
    print(f"Metrics - Accuracy: {accuracy:.4f}, Precision: {precision:.4f}, Recall: {recall:.4f}, F1: {f1:.4f}, AUC: {auc:.4f}")
    
    # Structure metrics JSON for SageMaker
    metrics_dict = {
        "classification_metrics": {
            "auc": {
                "value": float(auc),
                "standard_deviation": "NaN"
            },
            "accuracy": {
                "value": float(accuracy),
                "standard_deviation": "NaN"
            },
            "precision": {
                "value": float(precision),
                "standard_deviation": "NaN"
            },
            "recall": {
                "value": float(recall),
                "standard_deviation": "NaN"
            },
            "f1": {
                "value": float(f1),
                "standard_deviation": "NaN"
            }
        }
    }
    
    # Write to evaluation.json
    os.makedirs(output_dir, exist_ok=True)
    output_path = os.path.join(output_dir, "evaluation.json")
    print(f"Writing metrics to: {output_path}")
    with open(output_path, "w") as f:
        json.dump(metrics_dict, f, indent=4)
        
    print("Evaluation completed successfully.")

if __name__ == "__main__":
    main()
