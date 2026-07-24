# 1. SNS Alert Topic
resource "aws_sns_topic" "mlops_alerts" {
  name = "${var.project_name}-alerts-topic-${random_id.suffix.hex}"
}

# 2. SNS Email Subscription
resource "aws_sns_topic_subscription" "email_sub" {
  topic_arn = aws_sns_topic.mlops_alerts.arn
  protocol  = "email"
  endpoint  = var.alert_email
}

# 3. CloudWatch Alarm: SageMaker Endpoint Latency
# Triggered if latency exceeds 1 second (1000 ms) for 3 consecutive periods of 1 minute
resource "aws_cloudwatch_metric_alarm" "endpoint_latency" {
  alarm_name          = "${var.project_name}-endpoint-latency-alarm"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 3
  metric_name         = "ModelLatency"
  namespace           = "AWS/SageMaker"
  period              = 60
  statistic           = "Average"
  threshold           = 1000000 # Microseconds (1 second = 1,000,000 microseconds)
  alarm_description   = "Alarm when model invocation latency on SageMaker endpoint exceeds 1 second."
  alarm_actions       = [aws_sns_topic.mlops_alerts.arn]

  dimensions = {
    EndpointName = "${var.project_name}-endpoint"
    VariantName  = "AllTraffic"
  }
}

# 4. CloudWatch Alarm: SageMaker Endpoint Errors (5XX)
# Triggered if there are any 5XX errors returned by the endpoint
resource "aws_cloudwatch_metric_alarm" "endpoint_errors" {
  alarm_name          = "${var.project_name}-endpoint-errors-alarm"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = "Invocation5XXErrors"
  namespace           = "AWS/SageMaker"
  period              = 60
  statistic           = "Sum"
  threshold           = 0
  alarm_description   = "Alarm when SageMaker endpoint returns 5XX HTTP errors."
  alarm_actions       = [aws_sns_topic.mlops_alerts.arn]

  dimensions = {
    EndpointName = "${var.project_name}-endpoint"
  }
}

# 5. CloudWatch Alarm: Data Quality / Concept Drift
# Triggered by SageMaker Model Monitor when a violation is detected.
# Model Monitor publishes "Violations" metric to AWS/SageMaker/ModelMonitor namespace.
resource "aws_cloudwatch_metric_alarm" "concept_drift" {
  alarm_name          = "${var.project_name}-model-drift-alarm"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = "BaselineViolations"
  namespace           = "AWS/SageMaker/ModelMonitor"
  period              = 3600 # Check hourly
  statistic           = "Sum"
  threshold           = 0
  alarm_description   = "Alarm when SageMaker Model Monitor detects data quality/schema violations or feature drift."
  alarm_actions       = [aws_sns_topic.mlops_alerts.arn]

  dimensions = {
    EndpointName = "${var.project_name}-endpoint"
  }
}
