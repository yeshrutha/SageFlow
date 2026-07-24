import os
import glob
import pandas as pd
import numpy as np

def clean_and_encode(df):
    """
    Cleans the dataframe, maps target 'Churn' to binary, 
    and performs dummy encoding of categorical features.
    """
    # Create a copy to avoid SettingWithCopyWarning
    df = df.copy()
    
    # 1. Drop customerID since it's an identifier
    if "customerID" in df.columns:
        df = df.drop(columns=["customerID"])
    
    # 2. Preprocess TotalCharges (often contains empty spaces)
    if "TotalCharges" in df.columns:
        df["TotalCharges"] = pd.to_numeric(df["TotalCharges"].replace(" ", np.nan), errors="coerce")
        # Fill missing TotalCharges with median
        total_charges_median = df["TotalCharges"].median()
        df["TotalCharges"] = df["TotalCharges"].fillna(total_charges_median)

    # 3. Handle missing values in numerical columns
    num_cols = df.select_dtypes(include=[np.number]).columns
    for col in num_cols:
        df[col] = df[col].fillna(df[col].median())

    # 4. Map Target 'Churn' to 1/0
    if "Churn" in df.columns:
        df["Churn"] = df["Churn"].map({"Yes": 1, "No": 0})
        # If any NaN, fill with 0
        df["Churn"] = df["Churn"].fillna(0).astype(int)

    # 5. Handle missing values in categorical columns and perform dummy encoding
    cat_cols = df.select_dtypes(include=["object"]).columns.tolist()
    
    # Fill categoricals with mode
    for col in cat_cols:
        if df[col].mode().shape[0] > 0:
            df[col] = df[col].fillna(df[col].mode()[0])
        else:
            df[col] = df[col].fillna("Unknown")

    # One-hot encode categorical features (except target 'Churn')
    # If Churn is categorical, it is handled above.
    features_to_encode = [col for col in cat_cols if col != "Churn"]
    df = pd.get_dummies(df, columns=features_to_encode, drop_first=True)

    # Ensure all boolean dummy columns are converted to int 0/1
    for col in df.columns:
        if df[col].dtype == bool:
            df[col] = df[col].astype(int)

    # 6. Reorder so target 'Churn' is the first column (SageMaker XGBoost requirement)
    if "Churn" in df.columns:
        cols = ["Churn"] + [col for col in df.columns if col != "Churn"]
        df = df[cols]
        
    return df

def main():
    print("Starting preprocessing script...")
    
    input_dir = "/opt/ml/processing/input"
    train_dir = "/opt/ml/processing/train"
    val_dir = "/opt/ml/processing/validation"
    test_dir = "/opt/ml/processing/test"

    # Create output directories if they do not exist (useful for local test running)
    os.makedirs(train_dir, exist_ok=True)
    os.makedirs(val_dir, exist_ok=True)
    os.makedirs(test_dir, exist_ok=True)

    # Find the input CSV file
    csv_files = glob.glob(os.path.join(input_dir, "*.csv"))
    if not csv_files:
        raise ValueError(f"No CSV files found in input directory: {input_dir}")
    
    input_file = csv_files[0]
    print(f"Reading input file: {input_file}")
    df = pd.read_csv(input_file)
    
    # Process
    processed_df = clean_and_encode(df)
    print(f"Data shape after cleaning and encoding: {processed_df.shape}")

    # Split: Train 70%, Val 15%, Test 15%
    # We use random state for reproducibility
    np.random.seed(42)
    permuted_indices = np.random.permutation(len(processed_df))
    
    train_end = int(0.70 * len(processed_df))
    val_end = int(0.85 * len(processed_df))
    
    train_indices = permuted_indices[:train_end]
    val_indices = permuted_indices[train_end:val_end]
    test_indices = permuted_indices[val_end:]
    
    train_df = processed_df.iloc[train_indices]
    val_df = processed_df.iloc[val_indices]
    test_df = processed_df.iloc[test_indices]
    
    print(f"Train size: {len(train_df)}, Val size: {len(val_df)}, Test size: {len(test_df)}")

    # Save to CSV
    # SageMaker XGBoost expects no header and target in first column for training/validation
    train_path = os.path.join(train_dir, "train.csv")
    val_path = os.path.join(val_dir, "validation.csv")
    test_path = os.path.join(test_dir, "test.csv")
    
    train_df.to_csv(train_path, header=False, index=False)
    val_df.to_csv(val_path, header=False, index=False)
    
    # Save test set WITH headers to make it easier for evaluation script to parse
    test_df.to_csv(test_path, header=True, index=False)
    
    print("Preprocessing completed successfully.")

if __name__ == "__main__":
    main()
