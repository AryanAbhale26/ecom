# Boutique Microservices — Cloud-Native E-Commerce, DevSecOps & AIOps Platform

A complete end-to-end cloud-native project combining a **7-service e-commerce application**, **Terraform IaC**, **DevSecOps CI/CD** (GitHub Actions, SonarQube, Trivy), **GitOps on AWS EKS** (ArgoCD + Kustomize), **Observability & Email Alerting** (Prometheus, Grafana, Alertmanager, Fluent Bit), and an **AIOps Assistant ("Kira")** powered by **Gemini API / AWS Bedrock + AWS Lambda**.

![Entire Pipeline Overview](Readme_ss/Entire_pipeline_overview.webp)

---

## How the Whole System Works (Simple Flow)

There are **3 main flows** working together in this project:

### 1. Application Traffic Flow (How a Shopper Uses the Site)
```
Browser ──▶ Frontend (Nginx + React :30000) ──▶ Razorpay Checkout (UPI / Card)
                │
                ▼ /api/*
          API Gateway (:3001)
                │
    ┌───────────┼──────────────┬──────────────┐
    ▼           ▼              ▼              ▼
Auth (:3002) Products (:3003) Orders (:3005) Users (:3006)
    ▲           ▲              │
    └───────────┴──────────────┘  (Orders verifies JWT via Auth & prices via Products)
                │
                ▼
         PostgreSQL (:5432)
   (auth_db, products_db, orders_db, users_db)
```
1. The user opens the **Frontend** (React SPA served by Nginx).
2. All `/api/*` requests are forwarded by Nginx to the **API Gateway**, which strips the prefix and routes to the right microservice (`auth`, `product-service`, `orders`, `user-service`).
3. When placing an order, `orders` verifies the user's JWT with `auth`, fetches real catalog prices from `product-service`, and creates/verifies payments with **Razorpay**.

---

### 2. DevSecOps CI/CD & GitOps Flow (How Code Reaches EKS)
```
Developer ──▶ git push ──▶ GitHub Actions CI (.github/workflows/ci.yml)
                              │
                              ├── 1. SonarQube (EC2 :9000) ──▶ Code Quality & SAST Scan
                              ├── 2. Trivy Config Scan     ──▶ Terraform & K8s YAML Check
                              ├── 3. Docker Build (×7) + Trivy Image CVE Scan
                              ├── 4. Push Tagged Images (:git-sha) ──▶ Amazon ECR
                              └── 5. Update Image Tags in gitops/k8s/*.yml & Commit
                                                                        │
                                                                        ▼
                                                             ArgoCD (EKS :30080)
                                                               (Auto-Sync + Email Alert)
                                                                        │
                                                                        ▼
                                                         Boutique Namespace (EKS Pods)
```
1. **Code Quality & Security (CI):** GitHub Actions runs **SonarQube** on the source code and **Trivy** on Terraform/Kubernetes configs.
2. **Build, Scan & Push:** A 7-service Docker matrix builds every service image, scans each image with **Trivy** for CVEs, and pushes tagged images (`:${{ github.sha }}`) to **Amazon ECR**.
3. **GitOps Sync (CD):** CI updates the image tags in `gitops/k8s/` and commits back to GitHub. **ArgoCD** (`automated: prune + selfHeal`) detects the change, deploys the updated pods via **Kustomize**, and sends an HTML **email notification** on success, failure, or degraded health.

---

### 3. Observability & AIOps Flow (Monitoring + Kira)
```
EKS Boutique Pods ──▶ /metrics ──▶ Prometheus (:30090) ──▶ Grafana (:30300)
        │                                    │
        │                                    ▼ (Pod Crash / NotReady Rules)
        │                              Alertmanager ──▶ Email Alert (Gmail SMTP)
        │
        └──▶ Container Logs ──▶ Fluent Bit ──▶ CloudWatch Logs (/eks/boutique/pods)

Engineer ──▶ Kira UI (Streamlit) ──▶ Gemini API (or Bedrock)
                                         │ (Function Calling)
                                         ▼
                                   3 AWS Lambdas
                    ┌────────────────────┼────────────────────┐
                    ▼                    ▼                    ▼
               fetch_logs          fetch_metrics        fetch_health
           (CloudWatch Logs)       (Prometheus)       (EKS + Prometheus)
```
1. **Metrics & Alerts:** Prometheus scrapes `/metrics` from the app (`ServiceMonitor`), visualizes them in **Grafana**, and evaluates `PrometheusRule` alerts (`BoutiquePodCrashLooping`, `BoutiquePodNotReady`, `BoutiqueDeploymentReplicasMismatch`) to send HTML **Alertmanager emails**.
2. **Centralized Logs:** **Fluent Bit** forwards all container logs from EKS to **AWS CloudWatch** (`/eks/boutique/pods`).
3. **AIOps Assistant (Kira):** Instead of manually digging through dashboards and logs, you ask **Kira** (Streamlit chat UI). **Gemini** (`gemini-3.5-flash-lite`) or **AWS Bedrock** calls your **3 AWS Lambdas** (`fetch_logs`, `fetch_metrics`, `fetch_health`) to inspect live CloudWatch Logs, Prometheus metrics, and EKS cluster health, then returns a structured **Root Cause, Evidence, Immediate Fix, and Prevention** report.

---

## Live Screenshots

### DevSecOps CI/CD Pipeline (GitHub Actions + SonarQube + Trivy + ECR)
![CI/CD Pipeline](Readme_ss/CI.png)

### GitOps Deployment (ArgoCD on AWS EKS)
![ArgoCD Dashboard](Readme_ss/Argocd.png)

### Observability (Grafana & Prometheus Metrics)
![Grafana Dashboard](Readme_ss/Grafana.png)

### Kira — AIOps Assistant (Gemini + AWS Lambdas)
![Kira AIOps Assistant](Readme_ss/ai_agent.png)

### Email Alerting (ArgoCD & Prometheus Alertmanager)
![Healthy Pod Notification](Readme_ss/healthy_pod.jpg)
![CrashLoopBackOff Resolved Alert](Readme_ss/crashoffresolved.jpg)
![Kube Controller Manager Down Alert](Readme_ss/kubecontroller%20manager%20down.jpg)

---

## What Each Part Does

| Component | Location | Purpose |
| :--- | :--- | :--- |
| **Application & Docker Compose** | [`projects/boutique-microservices/`](projects/boutique-microservices) | 7-service React + Node.js/TypeScript + PostgreSQL app with Razorpay checkout and local Docker Compose setup |
| **Terraform Infrastructure** | [`projects/Infrastructure/`](projects/Infrastructure) | Modular IaC (`vpc`, `eks`, `ecr`, `argocd`) provisioning VPC, EKS cluster + Spot node, 7 ECR repos, ArgoCD, and `kube-prometheus-stack` |
| **CI Pipeline (DevSecOps)** | [`.github/workflows/ci.yml`](.github/workflows/ci.yml) & [`sonar-project.properties`](sonar-project.properties) | Runs SonarQube SAST, Trivy IaC & Docker image scans, builds & pushes 7 images to ECR, and updates K8s manifests |
| **GitOps & K8s Manifests** | [`gitops/`](gitops) | ArgoCD `Application` (`argo-cd.yml`), Kustomize bundle (`kustomization.yml`), Deployments, Services (`NodePort`), DB StatefulSet/restore job, `ServiceMonitor`, `PrometheusRule`, and Grafana dashboard |
| **AIOps Assistant (Kira)** | [`projects/aiops-assistant/`](projects/aiops-assistant) | Streamlit UI (`app.py`), 3 AWS Lambda functions (`lambda/`), OpenAPI schemas (`schemas/`), IAM setup (`setup-iam.sh`), and Bedrock deploy script (`deploy.sh`) |

---

## Repository Structure

```text
.
├── .github/workflows/ci.yml              # GitHub Actions CI: SonarQube, Trivy, ECR push, K8s tag update
├── sonar-project.properties              # SonarQube source & exclusion config
├── projects/
│   ├── boutique-microservices/           # React frontend, API gateway, 5 backend services, Postgres, Compose
│   ├── Infrastructure/                   # Terraform root + modules (vpc, eks, ecr, argocd)
│   ├── aiops-assistant/                  # Kira Streamlit UI, 3 AWS Lambdas, schemas, deploy scripts
│   └── README.md                         # Step-by-step EKS deployment & operations guide
├── gitops/
│   ├── argo-cd.yml                       # ArgoCD Application (auto-sync + email notifications)
│   ├── kustomization.yml                 # Kustomize entrypoint for 'boutique' namespace
│   ├── namespace.yml                     # 'boutique' namespace
│   ├── secrets.example.yml               # Template for DB & Razorpay K8s secret
│   └── k8s/                              # Deployments, Services, StatefulSet, DB restore job, alerts, dashboard
└── docs/                                 # System design & workflow notes
```

---

## Quick Start

### 1. Run Locally (Docker Compose)
```bash
cd projects/boutique-microservices
cp .env.example .env   # Add Razorpay test keys if testing checkout
docker compose up -d --build
```
* **Frontend:** `http://localhost:3000` | **Gateway:** `http://localhost:3001` | **Prometheus:** `http://localhost:9090` | **Grafana:** `http://localhost:3007` (`admin` / `admin`)

### 2. Provision AWS Infrastructure (Terraform)
```bash
cd projects/Infrastructure
terraform init
terraform validate
terraform apply
```
Connect `kubectl` to EKS:
```bash
aws eks update-kubeconfig --region ap-southeast-2 --name eks-cluster
```

### 3. Configure & Run CI/CD
1. Add GitHub Repository Secrets: `AWS_REGION`, `AWS_ACCOUNT_ID`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `SONAR_HOST_URL`, `SONAR_TOKEN`.
2. Run **Boutique CI Pipeline** from the GitHub **Actions** tab.
3. Apply Kubernetes secrets and ArgoCD app:
   ```bash
   kubectl apply -f gitops/namespace.yml
   kubectl apply -f gitops/secrets.yml
   kubectl apply -f gitops/argo-cd.yml
   ```
4. Initialize PostgreSQL tables + Razorpay migration:
   ```bash
   kubectl apply -f gitops/k8s/database/restore-job.yml
   ```

### 4. Run Kira (AIOps Assistant)
```bash
cd projects/aiops-assistant
python -m venv .venv
.\.venv\Scripts\Activate.ps1            # Windows PowerShell
pip install -r requirements.txt
cp .env.example .env                    # Add GEMINI_API_KEY (or BEDROCK_AGENT_ID) & Lambda names
streamlit run app.py
```

For detailed setup, port-forwarding, and troubleshooting steps, see [`projects/README.md`](projects/README.md).
