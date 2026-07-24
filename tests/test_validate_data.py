import os
import tempfile
import pytest
import sys

# Ensure src is in python path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "../src")))

from validation.validate_data import validate_csv, REQUIRED_COLUMNS

@pytest.fixture
def base_headers():
    return list(REQUIRED_COLUMNS)

def create_temp_csv(headers, rows):
    """Helper to create a temporary CSV file with the given headers and rows."""
    temp_file = tempfile.NamedTemporaryFile(mode="w", delete=False, suffix=".csv", newline="")
    try:
        # Write headers
        temp_file.write(",".join(headers) + "\n")
        # Write rows
        for row in rows:
            temp_file.write(",".join(map(str, row)) + "\n")
        temp_file.close()
        return temp_file.name
    except Exception as e:
        os.unlink(temp_file.name)
        raise e

def test_validate_csv_success(base_headers):
    # Create 10 valid rows
    rows = []
    for i in range(12):
        row = [
            f"cust-{i}", "Male", "0", "No", "No", "10", "Yes", "No", "DSL", 
            "Yes", "No", "No", "No", "No", "No", "Month-to-month", "Yes", 
            "Mailed check", "50.0", "500.0", "No"
        ]
        rows.append(row)
    
    file_path = create_temp_csv(base_headers, rows)
    try:
        is_valid, msg = validate_csv(file_path)
        assert is_valid is True
        assert "Data validation passed" in msg
    finally:
        os.unlink(file_path)

def test_validate_csv_missing_column(base_headers):
    # Remove one column from header
    bad_headers = list(base_headers)
    bad_headers.remove("gender")
    
    rows = []
    for i in range(12):
        row = [
            f"cust-{i}", "0", "No", "No", "10", "Yes", "No", "DSL", 
            "Yes", "No", "No", "No", "No", "No", "Month-to-month", "Yes", 
            "Mailed check", "50.0", "500.0", "No"
        ]
        rows.append(row)
        
    file_path = create_temp_csv(bad_headers, rows)
    try:
        is_valid, msg = validate_csv(file_path)
        assert is_valid is False
        assert "Schema check failed" in msg
    finally:
        os.unlink(file_path)

def test_validate_csv_too_few_rows(base_headers):
    # Only 5 rows (minimum required is 10)
    rows = []
    for i in range(5):
        row = [
            f"cust-{i}", "Male", "0", "No", "No", "10", "Yes", "No", "DSL", 
            "Yes", "No", "No", "No", "No", "No", "Month-to-month", "Yes", 
            "Mailed check", "50.0", "500.0", "No"
        ]
        rows.append(row)
        
    file_path = create_temp_csv(base_headers, rows)
    try:
        is_valid, msg = validate_csv(file_path)
        assert is_valid is False
        assert "Row count check failed" in msg
    finally:
        os.unlink(file_path)

def test_validate_csv_too_many_nulls(base_headers):
    # Let's put null value ("") in 'Churn' column for 3 out of 12 rows (25% nulls, max allowed is 10%)
    rows = []
    for i in range(12):
        churn_val = "No"
        if i < 3:
            churn_val = "" # Null representation
        row = [
            f"cust-{i}", "Male", "0", "No", "No", "10", "Yes", "No", "DSL", 
            "Yes", "No", "No", "No", "No", "No", "Month-to-month", "Yes", 
            "Mailed check", "50.0", "500.0", churn_val
        ]
        rows.append(row)
        
    file_path = create_temp_csv(base_headers, rows)
    try:
        is_valid, msg = validate_csv(file_path)
        assert is_valid is False
        assert "Null threshold check failed" in msg
        assert "Churn" in msg
    finally:
        os.unlink(file_path)
