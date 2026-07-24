import os
import sys
import tempfile
import shutil
import pandas as pd
import pytest

# Ensure src is in python path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "../src")))

from training.train import train

def test_train_xgboost():
    # Create temp directory for data and model
    temp_dir = tempfile.mkdtemp()
    train_dir = os.path.join(temp_dir, "train")
    val_dir = os.path.join(temp_dir, "validation")
    model_dir = os.path.join(temp_dir, "model")
    
    os.makedirs(train_dir)
    os.makedirs(val_dir)
    
    # 1. Generate dummy train and validation data
    # XGBoost requires target in the first column, no header
    # 15 rows of train data, 30 columns total
    train_data = pd.DataFrame(
        [[i % 2] + [float(i + j) for j in range(29)] for i in range(15)]
    )
    val_data = pd.DataFrame(
        [[i % 2] + [float(i + j + 1) for j in range(29)] for i in range(5)]
    )
    
    train_file = os.path.join(train_dir, "train.csv")
    val_file = os.path.join(val_dir, "validation.csv")
    
    train_data.to_csv(train_file, header=False, index=False)
    val_data.to_csv(val_file, header=False, index=False)
    
    # 2. Call train
    try:
        train(
            train_dir=train_dir,
            validation_dir=val_dir,
            model_dir=model_dir,
            max_depth=2,
            eta=0.1,
            num_round=5
        )
        
        # 3. Assert model.json exists in output directory
        model_path = os.path.join(model_dir, "model.json")
        assert os.path.exists(model_path)
        assert os.path.getsize(model_path) > 0
        
    finally:
        # Clean up temp files
        shutil.rmtree(temp_dir)
