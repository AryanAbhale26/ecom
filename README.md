# Boutique Microservices — Cloud-Native E-Commerce & DevSecOps Platform

A full-stack microservices e-commerce application deployed on **AWS EKS** (`ap-southeast-2`) using **Terraform**, **GitHub Actions**, **SonarQube**, **Trivy**, **Amazon ECR**, **ArgoCD + Kustomize**, and **Prometheus + Grafana** observability, with an **AWS Bedrock** AIOps assistant for incident diagnostics.

---

## Architecture Overview

### 1. DevSecOps CI/CD & GitOps Pipeline
```
Developer ──▶ GitHub ──▶ GitHub Actions CI
                              ├── 1. SonarQube SAST & Code Quality (EC2 :9000)
                              ├── 2. Trivy IaC Scan (Terraform + gitops/k8s)
                              ├── 3. Docker Build (7 Services) + Trivy Image CVE Scan
                              ├── 4. Push Tagged Images ──▶ Amazon ECR (ap-southeast-2)
                              └── 5. Update Image Tags ──▶ gitops/k8s/*.yml
                                                                 │
                                                                 ▼
                                                      ArgoCD (EKS :argocd)
                                                                 │
                                                                 ▼
                                                  Boutique App (EKS :boutique)
```

### 2. Application & Kubernetes Runtime

```
Browser ──▶ Frontend (Nginx + React :3000) ──▶ Razorpay Checkout
                │
                ▼ /api/*
          API Gateway (:3001)
                │
    ┌───────────┼───────────┬───────────┐
    ▼           ▼           ▼           ▼
Auth (:3002) Products (:3003) Orders (:3005) Users (:3006)
    ▲           ▲           │ (+Razorpay)
    └───────────┴───────────┘
                │
                ▼
         PostgreSQL (:5432)
```

* **Frontend:** React + TypeScript SPA built in a multi-stage Docker image and served by Nginx (which also proxies `/api/*` to the API Gateway).
* **API Gateway:** Express + `http-proxy-middleware` routing `/api/auth`, `/api/products`, `/api/orders`, and `/api/users`.
* **Microservices:** `auth` (JWT auth), `product-service` (catalog & inventory), `orders` (checkout, order management, and Razorpay payments), `order-service`, and `user-service`.
* **Database:** PostgreSQL with separate logical databases (`auth_db`, `products_db`, `orders_db`, `users_db`).
* **Observability:** Prometheus scrapes `/metrics` from all services (`ServiceMonitor` in Kubernetes), visualized via a custom Grafana dashboard.

---

## Repository Structure

```text
.
├── .github/workflows/ci.yml           # GitHub Actions CI: builds 7 images, pushes to ECR, updates K8s tags
├── projects/
│   ├── boutique-microservices/        # Application source code & local Docker Compose stack
│   ├── Infrastructure/                # Modular Terraform (VPC, EKS, ECR, ArgoCD, kube-prometheus-stack)
│   ├── aiops-assistant/               # AWS Bedrock Agent + Lambda tools for log/cluster diagnostics
│   └── README.md                      # Detailed deployment & port-forwarding guide
├── gitops/
│   ├── argo-cd.yml                    # ArgoCD Application manifest
│   ├── kustomization.yml              # Kustomize entry point for the 'boutique' namespace
│   └── k8s/                           # Kubernetes Deployments, Services, StatefulSet, ServiceMonitor, Dashboard
└── docs/                              # Architecture & workflow notes
```

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | React, TypeScript, Material UI, Tailwind CSS, Nginx |
| **Backend** | Node.js, Express, TypeScript, Razorpay SDK |
| **Database** | PostgreSQL 15 |
| **Containers** | Docker (multi-stage builds), Docker Compose |
| **Infrastructure as Code** | Terraform (`vpc`, `eks`, `ecr`, `argocd` modules) |
| **Container Registry** | Amazon ECR |
| **Orchestration** | Kubernetes (Amazon EKS) |
| **CI/CD** | GitHub Actions |
| **Security & Quality (DevSecOps)** | SonarQube (SAST), Trivy (Image & IaC CVE Scanning) |
| **GitOps** | ArgoCD + Kustomize |
| **Monitoring** | Prometheus + Grafana (`kube-prometheus-stack`) |
| **AIOps** | AWS Bedrock Agent + AWS Lambda |

---

## Quick Start

### 1. Run Locally with Docker Compose
```bash
cd projects/boutique-microservices
cp .env.example .env   # Add Razorpay test keys if testing checkout
docker compose up -d --build
```
* **Frontend:** `http://localhost:3000`
* **API Gateway:** `http://localhost:3001`
* **Prometheus:** `http://localhost:9090`
* **Grafana:** `http://localhost:3007` (`admin` / `admin`)

### 2. Provision AWS Infrastructure (Terraform)
```bash
cd projects/Infrastructure
terraform init
terraform validate
terraform apply
```
This provisions the VPC, EKS cluster + managed node group, 7 ECR repositories, and installs **ArgoCD** and **kube-prometheus-stack** via Helm.

### 3. CI/CD & GitOps Deployment
1. Run the **Boutique CI Pipeline** ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) to build all 7 images, push them to ECR, and update image tags in `gitops/k8s/`.
2. Apply secrets manually (`kubectl apply -f gitops/secrets.yml` using [`gitops/secrets.example.yml`](gitops/secrets.example.yml)).
3. Apply [`gitops/argo-cd.yml`](gitops/argo-cd.yml) so ArgoCD syncs [`gitops/`](gitops/) into the `boutique` namespace.

For full step-by-step deployment and port-forwarding instructions, see [`projects/README.md`](projects/README.md).
