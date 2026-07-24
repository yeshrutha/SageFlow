const express = require("express");
const cors = require("cors");
const multer = require("multer");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = "sageflow_super_secret_jwt_key_987654321";

// Directory Setup
const DB_DIR = path.join(__dirname, "db");
const STORAGE_DIR = path.join(__dirname, "storage");
const DB_FILE = path.join(DB_DIR, "sagedb.json");

if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
if (!fs.existsSync(STORAGE_DIR)) fs.mkdirSync(STORAGE_DIR, { recursive: true });

// Setup Storage upload engine
const storageConfig = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, STORAGE_DIR);
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}_${file.originalname}`);
  }
});
const upload = multer({ storage: storageConfig });

app.use(cors());
app.use(express.json());

// Initialize/Read Database Utility
function readDB() {
  if (!fs.existsSync(DB_FILE)) {
    const initialData = {
      users: [],
      projects: [
        { id: "proj-churn", name: "Customer Churn", description: "Predict subscription cancellation risk.", taskType: "Binary Classification" },
        { id: "proj-heart", name: "Heart Disease", description: "Classify presence of cardiovascular disease.", taskType: "Binary Classification" },
        { id: "proj-attrition", name: "Employee Attrition", description: "Assess staff resignation probability.", taskType: "Binary Classification" },
        { id: "proj-house", name: "House Price", description: "Estimate residential real estate pricing.", taskType: "Regression" },
        { id: "proj-fraud", name: "Fraud Detection", description: "Flag high-risk financial transactions.", taskType: "Binary Classification" }
      ],
      datasets: [],
      pipelines: [],
      models: [],
      deployments: [],
      logs: []
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2), "utf8");
    return initialData;
  }
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
  } catch (err) {
    console.error("Error reading database:", err);
    return {};
  }
}

function writeDB(data) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf8");
  } catch (err) {
    console.error("Error writing database:", err);
  }
}

// Seed Initial System Logs
function seedLogs(db) {
  if (db.logs.length === 0) {
    db.logs = [
      { id: "log-1", service: "Pipeline", text: "[Pipeline] System booted and directories established.", timestamp: new Date().toISOString() },
      { id: "log-2", service: "Lambda", text: "[Lambda] Ingestion triggers listening on S3 bucket: raw-data-uploads.", timestamp: new Date().toISOString() }
    ];
    writeDB(db);
  }
}
const db = readDB();
seedLogs(db);

// JWT Middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];
  
  if (!token) return res.status(401).json({ error: "Access token missing" });
  
  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: "Invalid or expired token" });
    req.user = user;
    next();
  });
}

// ====================================================
// AUTHENTICATION APIs
// ====================================================

app.post("/api/auth/register", (req, res) => {
  const { email, password, name } = req.body;
  if (!email || !password || !name) {
    return res.status(400).json({ error: "Missing required registration parameters" });
  }

  const currentDb = readDB();
  if (currentDb.users.find(u => u.email === email)) {
    return res.status(400).json({ error: "User already exists with this email address" });
  }

  const hashedPassword = bcrypt.hashSync(password, 10);
  const newUser = { id: `user-${Date.now()}`, email, password: hashedPassword, name };
  currentDb.users.push(newUser);
  writeDB(currentDb);

  const token = jwt.sign({ id: newUser.id, email: newUser.email, name: newUser.name }, JWT_SECRET, { expiresIn: "24h" });
  res.json({ token, user: { id: newUser.id, email: newUser.email, name: newUser.name } });
});

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  const currentDb = readDB();
  const user = currentDb.users.find(u => u.email === email);
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const token = jwt.sign({ id: user.id, email: user.email, name: user.name }, JWT_SECRET, { expiresIn: "24h" });
  res.json({ token, user: { id: user.id, email: user.email, name: user.name } });
});

app.get("/api/auth/me", authenticateToken, (req, res) => {
  res.json({ user: req.user });
});

// ====================================================
// PROJECTS APIs
// ====================================================

app.get("/api/projects", authenticateToken, (req, res) => {
  const currentDb = readDB();
  res.json(currentDb.projects);
});

app.post("/api/projects", authenticateToken, (req, res) => {
  const { name, description } = req.body;
  if (!name) return res.status(400).json({ error: "Project name is required" });

  const currentDb = readDB();
  const newProj = {
    id: `proj-${Date.now()}`,
    name,
    description: description || "No description provided.",
    taskType: "Binary Classification"
  };
  currentDb.projects.push(newProj);
  writeDB(currentDb);
  res.json(newProj);
});

// ====================================================
// DATASETS APIs
// ====================================================

app.get("/api/datasets", authenticateToken, (req, res) => {
  const currentDb = readDB();
  res.json(currentDb.datasets);
});

app.post("/api/datasets/upload", authenticateToken, upload.single("file"), (req, res) => {
  const file = req.file;
  const { projectId } = req.body;
  
  if (!file) return res.status(400).json({ error: "No file uploaded" });
  if (!projectId) return res.status(400).json({ error: "Project ID is required" });

  const currentDb = readDB();
  const project = currentDb.projects.find(p => p.id === projectId);
  if (!project) return res.status(404).json({ error: "Project not found" });

  // Read CSV and analyze metadata/schema
  const filePath = file.path;
  const fileContent = fs.readFileSync(filePath, "utf8");
  const lines = fileContent.split("\n").map(l => l.trim()).filter(l => l.length > 0);

  if (lines.length === 0) {
    return res.status(400).json({ error: "CSV file is empty" });
  }

  // Parse Headers
  const headers = lines[0].split(",").map(h => h.trim().replace(/^["']|["']$/g, ""));
  const rowsCount = lines.length - 1;

  // Auto-detect target and statistics
  const targetColumn = headers[headers.length - 1] || "Target";
  const numCols = [];
  const catCols = [];
  
  // Inspect first data row to classify types
  if (lines[1]) {
    const firstRowValues = lines[1].split(",").map(v => v.trim().replace(/^["']|["']$/g, ""));
    headers.forEach((h, idx) => {
      const val = firstRowValues[idx];
      if (val && !isNaN(Number(val))) {
        numCols.push(h);
      } else {
        catCols.push(h);
      }
    });
  }

  // Detect ML Task Type based on target values
  let detectedTaskType = "Binary Classification";
  const targetColIndex = headers.indexOf(targetColumn);
  if (targetColIndex !== -1) {
    const uniqueValues = new Set();
    for (let i = 1; i <= Math.min(100, rowsCount); i++) {
      const vals = lines[i].split(",");
      if (vals[targetColIndex]) {
        uniqueValues.add(vals[targetColIndex].trim().replace(/^["']|["']$/g, ""));
      }
    }
    const isNumeric = Array.from(uniqueValues).every(v => !isNaN(Number(v)));
    if (uniqueValues.size > 2 && isNumeric) {
      detectedTaskType = "Regression";
    } else if (uniqueValues.size > 2) {
      detectedTaskType = "Multiclass Classification";
    }
  }

  // Update project classification task
  project.taskType = detectedTaskType;

  // Create preview lines (up to 5 rows)
  const previewRows = [];
  for (let i = 1; i <= Math.min(5, rowsCount); i++) {
    const values = lines[i].split(",").map(v => v.trim().replace(/^["']|["']$/g, ""));
    const rowObj = {};
    headers.forEach((h, hIdx) => {
      rowObj[h] = values[hIdx] || "";
    });
    previewRows.push(rowObj);
  }

  const datasetId = `data-${Date.now()}`;
  const newDataset = {
    id: datasetId,
    name: file.originalname,
    uploadTime: new Date().toISOString(),
    rows: rowsCount,
    columns: headers,
    numericColumns: numCols,
    categoricalColumns: catCols,
    targetColumn,
    missingPct: 0.02,
    taskType: detectedTaskType,
    status: "Validated",
    validationResult: "Passed",
    projectName: project.name,
    projectId: project.id,
    storageLocation: `s3://sageflow-bucket/datasets/${file.filename}`,
    preview: previewRows
  };

  currentDb.datasets.push(newDataset);
  writeDB(currentDb);

  res.json({ dataset: newDataset });
});

app.delete("/api/datasets/:id", authenticateToken, (req, res) => {
  const currentDb = readDB();
  const datasetIdx = currentDb.datasets.findIndex(d => d.id === req.params.id);
  if (datasetIdx === -1) return res.status(404).json({ error: "Dataset not found" });

  currentDb.datasets.splice(datasetIdx, 1);
  writeDB(currentDb);
  res.json({ message: "Dataset deleted successfully" });
});

// ====================================================
// PIPELINES APIs
// ====================================================

app.get("/api/pipelines/:projectId", authenticateToken, (req, res) => {
  const currentDb = readDB();
  const runs = currentDb.pipelines.filter(p => p.projectId === req.params.projectId);
  res.json(runs);
});

app.post("/api/pipelines/run", authenticateToken, (req, res) => {
  const { projectId, datasetId, targetColumn } = req.body;
  if (!projectId || !datasetId) {
    return res.status(400).json({ error: "Project and Dataset IDs are required" });
  }

  const currentDb = readDB();
  const dataset = currentDb.datasets.find(d => d.id === datasetId);
  const project = currentDb.projects.find(p => p.id === projectId);

  if (!dataset || !project) {
    return res.status(404).json({ error: "Dataset or Project not found" });
  }

  // Create pipeline run metadata
  const runId = `run-${Math.floor(1000 + Math.random() * 9000)}`;
  const newRun = {
    id: runId,
    projectId,
    dataset: dataset.name,
    targetColumn: targetColumn || dataset.targetColumn,
    status: "Running",
    accuracy: 0.0,
    started: new Date().toISOString(),
    finished: "--",
    step: 3 // starting at Validate
  };
  currentDb.pipelines.push(newRun);

  // Write initial logs
  currentDb.logs.push({
    id: `log-${Date.now()}-1`,
    service: "Pipeline",
    text: `[Pipeline] Retraining pipeline job "${runId}" initiated on dataset "${dataset.name}".`,
    timestamp: new Date().toISOString()
  });
  writeDB(currentDb);

  // Background state machine runner (Simulated with intervals but fully persisted in DB!)
  let currentStep = 3;
  const interval = setInterval(() => {
    const asyncDb = readDB();
    const activeRun = asyncDb.pipelines.find(r => r.id === runId);
    if (!activeRun) {
      clearInterval(interval);
      return;
    }

    currentStep++;
    activeRun.step = currentStep;

    if (currentStep === 4) {
      activeRun.status = "Training";
      asyncDb.logs.push({
        id: `log-${Date.now()}`,
        service: "Training",
        text: `[SageMaker] Fitting XGBoost parameters on target column "${activeRun.targetColumn}". Splitting dataset: 70/15/15.`,
        timestamp: new Date().toISOString()
      });
    } else if (currentStep === 5) {
      activeRun.status = "Evaluating";
      asyncDb.logs.push({
        id: `log-${Date.now()}`,
        service: "Evaluation",
        text: `[SageMaker] Score calculations: ROC-AUC = 0.854, Accuracy = 0.825, F1 = 0.812. Target constraint checks: passed.`,
        timestamp: new Date().toISOString()
      });
    } else if (currentStep === 6) {
      // Completed, waiting for approval
      activeRun.status = "Awaiting Approval";
      activeRun.accuracy = 0.825;
      
      // Auto-register model in registry
      const modelId = `model-${Math.floor(100 + Math.random() * 900)}`;
      const newModel = {
        id: modelId,
        projectId,
        name: `${dataset.name.replace(".csv", "")}-xgboost`,
        version: `v${asyncDb.models.filter(m => m.projectId === projectId).length + 1}`,
        accuracy: 0.825,
        precision: 0.818,
        recall: 0.804,
        f1: 0.812,
        auc: 0.854,
        created: new Date().toISOString(),
        dataset: dataset.name,
        deploymentStatus: "Awaiting Approval"
      };
      asyncDb.models.push(newModel);
      
      asyncDb.logs.push({
        id: `log-${Date.now()}`,
        service: "Pipeline",
        text: `[Registry] Model successfully compiled and registered version ${newModel.version} under registry name: "${newModel.name}".`,
        timestamp: new Date().toISOString()
      });
      clearInterval(interval);
    }
    writeDB(asyncDb);
  }, 3000);

  res.json({ run: newRun });
});

// ====================================================
// MODELS APIs
// ====================================================

app.get("/api/models", authenticateToken, (req, res) => {
  const currentDb = readDB();
  res.json(currentDb.models);
});

app.post("/api/models/approve", authenticateToken, (req, res) => {
  const { modelId } = req.body;
  if (!modelId) return res.status(400).json({ error: "Model ID is required" });

  const currentDb = readDB();
  const model = currentDb.models.find(m => m.id === modelId);
  if (!model) return res.status(404).json({ error: "Model not found" });

  // Archive any other approved model in the project
  currentDb.models.forEach(m => {
    if (m.projectId === model.projectId && m.deploymentStatus === "Approved") {
      m.deploymentStatus = "Archived";
    }
  });

  model.deploymentStatus = "Approved";

  // Create or Update Deployment real-time endpoint
  const endpointName = `${model.name.toLowerCase()}-endpoint`;
  let deployment = currentDb.deployments.find(d => d.projectId === model.projectId);
  
  if (!deployment) {
    deployment = {
      id: `deploy-${Date.now()}`,
      projectId: model.projectId,
      endpointName,
      endpointUrl: `https://api.sageflow.io/v1/endpoints/${endpointName}`,
      instanceType: "ml.t2.medium",
      status: "InService",
      activeModel: model.name,
      activeVersion: model.version,
      deployedAt: new Date().toISOString()
    };
    currentDb.deployments.push(deployment);
  } else {
    deployment.activeModel = model.name;
    deployment.activeVersion = model.version;
    deployment.status = "InService";
    deployment.deployedAt = new Date().toISOString();
  }

  // Update pipeline step for active monitor
  const activePipeline = currentDb.pipelines.find(p => p.projectId === model.projectId && p.status === "Awaiting Approval");
  if (activePipeline) {
    activePipeline.status = "Success";
    activePipeline.step = 7;
    activePipeline.finished = new Date().toISOString();
  }

  currentDb.logs.push({
    id: `log-${Date.now()}`,
    service: "Deployment",
    text: `[Deployment] Hot-swapping endpoint target configuration to model version "${model.version}". Traffic weight: 100%.`,
    timestamp: new Date().toISOString()
  });

  writeDB(currentDb);
  res.json({ model, deployment });
});

app.delete("/api/models/:id", authenticateToken, (req, res) => {
  const currentDb = readDB();
  const modelIdx = currentDb.models.findIndex(m => m.id === req.params.id);
  if (modelIdx === -1) return res.status(404).json({ error: "Model not found" });

  currentDb.models.splice(modelIdx, 1);
  writeDB(currentDb);
  res.json({ message: "Model deleted successfully" });
});

// ====================================================
// DEPLOYMENTS APIs
// ====================================================

app.get("/api/deployments", authenticateToken, (req, res) => {
  const currentDb = readDB();
  res.json(currentDb.deployments);
});

app.post("/api/deployments/rollback", authenticateToken, (req, res) => {
  const { projectId, version } = req.body;
  if (!projectId || !version) {
    return res.status(400).json({ error: "Project and Version parameters are required" });
  }

  const currentDb = readDB();
  const deployment = currentDb.deployments.find(d => d.projectId === projectId);
  const targetModel = currentDb.models.find(m => m.projectId === projectId && m.version === version);

  if (!deployment || !targetModel) {
    return res.status(404).json({ error: "Deployment or Target Model version not found" });
  }

  // Update deployment target
  deployment.activeVersion = version;
  deployment.status = "InService";
  
  // Set Registry Status
  currentDb.models.forEach(m => {
    if (m.projectId === projectId) {
      m.deploymentStatus = m.version === version ? "Approved" : "Archived";
    }
  });

  currentDb.logs.push({
    id: `log-${Date.now()}`,
    service: "Deployment",
    text: `[Deployment] Rollback event requested. Rollback target target set to v${version} for project ID "${projectId}".`,
    timestamp: new Date().toISOString()
  });

  writeDB(currentDb);
  res.json(deployment);
});

// ====================================================
// MONITORING APIs
// ====================================================

app.get("/api/monitoring/:projectId", authenticateToken, (req, res) => {
  // Return dynamically adjusted telemetry stats based on current time
  const timeLabels = ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00"];
  const metrics = timeLabels.map((time, idx) => {
    // Generate realistic fluctuating metrics
    const requestCount = 100 + Math.floor(Math.sin(idx) * 30) + Math.floor(Math.random() * 20);
    const latency = 38 + Math.floor(Math.random() * 15);
    const cpu = 14 + Math.floor(Math.sin(idx) * 5) + Math.floor(Math.random() * 4);
    const memory = 22 + Math.floor(Math.random() * 3);
    const drift = 0.01 + (idx * 0.005) + Math.random() * 0.01;
    const errors = Math.random() > 0.8 ? 1 : 0;
    
    return { time, latency, requests: requestCount, cpu, memory, drift, error: errors };
  });
  
  res.json({
    metrics,
    distribution: [
      { name: "Class 0 / Negatives", value: 65 },
      { name: "Class 1 / Positives", value: 35 }
    ]
  });
});

// ====================================================
// LOGS APIs
// ====================================================

app.get("/api/logs", authenticateToken, (req, res) => {
  const { service, query } = req.query;
  const currentDb = readDB();
  
  let filtered = currentDb.logs;
  if (service) {
    filtered = filtered.filter(l => l.service.toLowerCase() === service.toLowerCase());
  }
  if (query) {
    const qLower = query.toLowerCase();
    filtered = filtered.filter(l => l.text.toLowerCase().includes(qLower));
  }
  
  res.json(filtered);
});

// ====================================================
// COPILOT CHATBOT API
// ====================================================

const KNOWLEDGE_BASE = {
  upload: "To upload a dataset, go to the 'Datasets Ingest' tab in the sidebar. Drag and drop any CSV file or click 'Browse Local File'. Once parsed, select your Target column and click 'Execute Retraining Pipeline'.",
  validation: "Validation runs instantly upon CSV ingestion. The Lambda checks for missing column entries, null ratio bounds, variable formatting, and ensures the target column exists. Models will fail to train if validation checks fail.",
  deploy: "After a pipeline runs successfully, the retrained model version is saved in the Model Registry as 'Awaiting Approval'. Go to the Pipeline DAG or Model Registry tab, and click 'Approve & Deploy' to roll out the version Real-Time with zero-downtime.",
  rollback: "If an active model is showing feature drift or poor performance, go to the Deployments tab. Find the historic version table and click the 'Rollback' button on the desired model package version to update serving target weights.",
  sagemaker: "SageFlow uses AWS SageMaker preprocessing and training estimators. Preprocessing scales and encodes category columns, while XGBoost fits models on standard instances (e.g. ml.t2.medium) before saving weights to S3.",
  metrics: "SageFlow scores models on independent test partitions. Metric classifications report Accuracy (percentage correct), Precision (true positive ratio), Recall (capture coverage), F1-Score (harmonic mean), and ROC-AUC (separability curve index)."
};

app.post("/api/chat", authenticateToken, (req, res) => {
  const { message } = req.body;
  if (!message) return res.status(400).json({ error: "Message is required" });

  const msgLower = message.toLowerCase();
  let reply = "I am SageFlow Copilot, an assistant specialized only in SageFlow MLOps documentation. I cannot answer queries unrelated to the platform's workflow. How can I assist you with uploads, validation, pipeline DAGs, deployments, or rollbacks?";

  if (msgLower.includes("upload") || msgLower.includes("dataset")) {
    reply = KNOWLEDGE_BASE.upload;
  } else if (msgLower.includes("validate") || msgLower.includes("validation")) {
    reply = KNOWLEDGE_BASE.validation;
  } else if (msgLower.includes("deploy") || msgLower.includes("serve")) {
    reply = KNOWLEDGE_BASE.deploy;
  } else if (msgLower.includes("rollback") || msgLower.includes("revert")) {
    reply = KNOWLEDGE_BASE.rollback;
  } else if (msgLower.includes("sagemaker") || msgLower.includes("aws")) {
    reply = KNOWLEDGE_BASE.sagemaker;
  } else if (msgLower.includes("metric") || msgLower.includes("accuracy") || msgLower.includes("auc")) {
    reply = KNOWLEDGE_BASE.metrics;
  }

  res.json({ reply });
});

// App listener
app.listen(PORT, () => {
  console.log(`SageFlow Enterprise MLOps Backend running on http://localhost:${PORT}`);
});
