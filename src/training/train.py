import os
import argparse
import pandas as pd
import xgboost as xgb

def train(train_dir, validation_dir, model_dir, max_depth, eta, num_round):
    """
    Loads data, trains an XGBoost classifier, and saves the model.
    """
    print(f"Loading training data from {train_dir}")
    train_file = os.path.join(train_dir, "train.csv")
    train_df = pd.read_csv(train_file, header=None)
    
    # Target is the first column, features are the rest
    y_train = train_df.iloc[:, 0]
    X_train = train_df.iloc[:, 1:]

    print(f"Loading validation data from {validation_dir}")
    val_file = os.path.join(validation_dir, "validation.csv")
    val_df = pd.read_csv(val_file, header=None)
    y_val = val_df.iloc[:, 0]
    X_val = val_df.iloc[:, 1:]

    print(f"Train features shape: {X_train.shape}, Validation features shape: {X_val.shape}")

    # Convert to DMatrix
    dtrain = xgb.DMatrix(X_train, label=y_train)
    dval = xgb.DMatrix(X_val, label=y_val)

    # Define hyperparameters
    params = {
        "max_depth": max_depth,
        "eta": eta,
        "objective": "binary:logistic",
        "eval_metric": "auc",
        "verbosity": 1
    }

    print("Starting XGBoost training...")
    evallist = [(dtrain, "train"), (dval, "validation")]
    
    # Train model
    bst = xgb.train(
        params, 
        dtrain, 
        num_boost_round=num_round, 
        evals=evallist,
        early_stopping_rounds=10
    )

    # Save model
    os.makedirs(model_dir, exist_ok=True)
    model_path = os.path.join(model_dir, "model.json")
    print(f"Saving model to {model_path}")
    bst.save_model(model_path)
    print("Training complete and model saved.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()

    # SageMaker container environment variables/arguments
    parser.add_argument("--train", type=str, default=os.environ.get("SM_CHANNEL_TRAIN", "/opt/ml/input/data/train"))
    parser.add_argument("--validation", type=str, default=os.environ.get("SM_CHANNEL_VALIDATION", "/opt/ml/input/data/validation"))
    parser.add_argument("--model-dir", type=str, default=os.environ.get("SM_MODEL_DIR", "/opt/ml/model"))
    
    # XGBoost hyperparameters
    parser.add_argument("--max_depth", type=int, default=5)
    parser.add_argument("--eta", type=float, default=0.2)
    parser.add_argument("--num_round", type=int, default=50)

    args, _ = parser.parse_known_args()

    train(
        train_dir=args.train,
        validation_dir=args.validation,
        model_dir=args.model_dir,
        max_depth=args.max_depth,
        eta=args.eta,
        num_round=args.num_round
    )
