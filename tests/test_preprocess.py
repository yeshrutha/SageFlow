import os
import sys
import pandas as pd
import numpy as np

# Ensure src is in python path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "../src")))

from preprocessing.preprocess import clean_and_encode

def test_clean_and_encode():
    # Construct a sample input dataframe resembling Churn data
    data = {
        "customerID": ["123-ABC", "456-DEF", "789-GHI", "012-JKL", "345-MNO"],
        "gender": ["Male", "Female", "Male", "Female", "Male"],
        "SeniorCitizen": [0, 1, 0, 0, 0],
        "Partner": ["Yes", "No", "No", "Yes", "No"],
        "Dependents": ["No", "No", "Yes", "No", "No"],
        "tenure": [1, 34, 2, 45, 10],
        "PhoneService": ["No", "Yes", "Yes", "No", "Yes"],
        "MultipleLines": ["No phone service", "No", "No", "No phone service", "Yes"],
        "InternetService": ["DSL", "DSL", "DSL", "DSL", "Fiber optic"],
        "OnlineSecurity": ["No", "Yes", "Yes", "Yes", "No"],
        "OnlineBackup": ["Yes", "No", "Yes", "No", "No"],
        "DeviceProtection": ["No", "Yes", "No", "Yes", "No"],
        "TechSupport": ["No", "No", "No", "Yes", "No"],
        "StreamingTV": ["No", "No", "No", "No", "Yes"],
        "StreamingMovies": ["No", "No", "No", "No", "Yes"],
        "Contract": ["Month-to-month", "One year", "Month-to-month", "One year", "Month-to-month"],
        "PaperlessBilling": ["Yes", "No", "Yes", "No", "Yes"],
        "PaymentMethod": ["Electronic check", "Mailed check", "Mailed check", "Bank transfer (automatic)", "Electronic check"],
        "MonthlyCharges": [29.85, 56.95, 53.85, 42.3, 70.7],
        "TotalCharges": ["29.85", "1889.5", " ", "1840.75", "151.65"], # Contains a space character " " representing null
        "Churn": ["No", "No", "Yes", "No", "Yes"]
    }
    
    df = pd.DataFrame(data)
    
    processed_df = clean_and_encode(df)
    
    # 1. Target column 'Churn' must be the first column
    assert processed_df.columns[0] == "Churn"
    
    # 2. 'customerID' column should have been dropped
    assert "customerID" not in processed_df.columns
    
    # 3. Churn mapped to 1 and 0
    assert set(processed_df["Churn"].unique()).issubset({0, 1})
    assert processed_df["Churn"].iloc[2] == 1 # "Yes" -> 1
    assert processed_df["Churn"].iloc[0] == 0 # "No" -> 0
    
    # 4. TotalCharges converted to numeric and empty space imputed
    assert pd.api.types.is_numeric_dtype(processed_df["TotalCharges"])
    # The empty space " " should be replaced by median of [29.85, 1889.5, 1840.75, 151.65] (which is (151.65 + 1840.75)/2 = 996.2)
    assert processed_df["TotalCharges"].iloc[2] > 0
    
    # 5. Dummy variables are generated and represent type int (0 or 1)
    assert "gender_Male" in processed_df.columns
    assert set(processed_df["gender_Male"].unique()).issubset({0, 1})
    assert processed_df["gender_Male"].iloc[0] == 1 # "Male" -> 1
    assert processed_df["gender_Male"].iloc[1] == 0 # "Female" -> 0
