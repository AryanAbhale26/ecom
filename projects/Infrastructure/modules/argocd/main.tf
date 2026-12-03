resource "kubernetes_namespace_v1" "argocd" {
  metadata {
    name = "argocd"
  }
}

resource "kubernetes_namespace_v1" "monitoring" {
  metadata {
    name = "monitoring"
  }
}

terraform {
  required_providers {
    kubernetes = {
      source  = "hashicorp/kubernetes"
    }
    helm = {
      source  = "hashicorp/helm"
    }
  }
}


resource "helm_release" "argocd" {
  name       = "argocd"
  namespace  = kubernetes_namespace_v1.argocd.metadata[0].name
  repository = "https://argoproj.github.io/argo-helm"
  chart      = "argo-cd"
  version    = "6.7.0"

  create_namespace = false

  values = [
    yamlencode({
      server = {
        service = {
          type          = "NodePort"
          nodePortHttp  = 30080
          nodePortHttps = 30443
        }
      }
      configs = {
        params = {
          "server.insecure" = true
        }
      }
      notifications = {
        enabled = true
        secret = {
          create = false
        }
        notifiers = {
          "service.email" = yamlencode({
            username = "djsvkm60009220162@gmail.com"
            password = "$email-password"
            host     = "smtp.gmail.com"
            port     = 587
            from     = "djsvkm60009220162@gmail.com"
          })
        }
        templates = {
          "template.app-deployed" = yamlencode({
            message = "Application {{.app.metadata.name}} is synced and healthy."
            email = {
              subject = "[ArgoCD] ✅ {{.app.metadata.name}} Deployed ({{.app.status.health.status}})"
              html    = <<-HTML
                <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
                  <div style="background:#16a34a;color:#ffffff;padding:16px 20px;">
                    <h2 style="margin:0;font-size:18px;">ArgoCD Deployment Succeeded</h2>
                  </div>
                  <div style="padding:20px;color:#1e293b;">
                    <p style="margin-top:0;">Application <strong>{{.app.metadata.name}}</strong> has been synced and is healthy.</p>
                    <table style="width:100%;border-collapse:collapse;font-size:14px;">
                      <tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Namespace</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;"><strong>{{.app.spec.destination.namespace}}</strong></td></tr>
                      <tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Sync Status</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;">{{.app.status.sync.status}}</td></tr>
                      <tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Health Status</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;">{{.app.status.health.status}}</td></tr>
                      <tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Revision</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;"><code>{{.app.status.sync.revision}}</code></td></tr>
                      <tr><td style="padding:8px;color:#64748b;">Repository</td><td style="padding:8px;">{{.app.spec.source.repoURL}}</td></tr>
                    </table>
                  </div>
                  <div style="background:#f8fafc;padding:12px 20px;font-size:12px;color:#64748b;">Boutique Microservices • EKS GitOps Platform</div>
                </div>
              HTML
            }
          })
          "template.app-sync-failed" = yamlencode({
            message = "Application {{.app.metadata.name}} sync failed: {{.app.status.operationState.message}}"
            email = {
              subject = "[ArgoCD] ❌ {{.app.metadata.name}} Sync Failed"
              html    = <<-HTML
                <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
                  <div style="background:#dc2626;color:#ffffff;padding:16px 20px;">
                    <h2 style="margin:0;font-size:18px;">ArgoCD Sync Failed</h2>
                  </div>
                  <div style="padding:20px;color:#1e293b;">
                    <p style="margin-top:0;">Sync failed for application <strong>{{.app.metadata.name}}</strong>.</p>
                    <table style="width:100%;border-collapse:collapse;font-size:14px;">
                      <tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Namespace</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;"><strong>{{.app.spec.destination.namespace}}</strong></td></tr>
                      <tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Phase</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;">{{.app.status.operationState.phase}}</td></tr>
                      <tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Revision</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;"><code>{{.app.status.sync.revision}}</code></td></tr>
                      <tr><td style="padding:8px;color:#64748b;">Error Message</td><td style="padding:8px;color:#b91c1c;">{{.app.status.operationState.message}}</td></tr>
                    </table>
                  </div>
                  <div style="background:#f8fafc;padding:12px 20px;font-size:12px;color:#64748b;">Boutique Microservices • EKS GitOps Platform</div>
                </div>
              HTML
            }
          })
          "template.app-health-degraded" = yamlencode({
            message = "Application {{.app.metadata.name}} health degraded ({{.app.status.health.status}})."
            email = {
              subject = "[ArgoCD] ⚠️ {{.app.metadata.name}} Health Degraded"
              html    = <<-HTML
                <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
                  <div style="background:#d97706;color:#ffffff;padding:16px 20px;">
                    <h2 style="margin:0;font-size:18px;">ArgoCD Application Health Degraded</h2>
                  </div>
                  <div style="padding:20px;color:#1e293b;">
                    <p style="margin-top:0;">Application <strong>{{.app.metadata.name}}</strong> needs attention.</p>
                    <table style="width:100%;border-collapse:collapse;font-size:14px;">
                      <tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Namespace</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;"><strong>{{.app.spec.destination.namespace}}</strong></td></tr>
                      <tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Health Status</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;"><strong>{{.app.status.health.status}}</strong></td></tr>
                      <tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Sync Status</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;">{{.app.status.sync.status}}</td></tr>
                      <tr><td style="padding:8px;color:#64748b;">Repository</td><td style="padding:8px;">{{.app.spec.source.repoURL}}</td></tr>
                    </table>
                  </div>
                  <div style="background:#f8fafc;padding:12px 20px;font-size:12px;color:#64748b;">Boutique Microservices • EKS GitOps Platform</div>
                </div>
              HTML
            }
          })
        }
        triggers = {
          "trigger.on-deployed" = yamlencode([
            {
              when = "app.status.operationState.phase in ['Succeeded'] and app.status.health.status == 'Healthy'"
              oncePer = "app.status.operationState.syncResult.revision"
              send = ["app-deployed"]
            }
          ])
          "trigger.on-sync-failed" = yamlencode([
            {
              when = "app.status.operationState.phase in ['Error', 'Failed']"
              send = ["app-sync-failed"]
            }
          ])
          "trigger.on-health-degraded" = yamlencode([
            {
              when = "app.status.health.status == 'Degraded'"
              send = ["app-health-degraded"]
            }
          ])
        }
      }
    })
  ]
}

resource "helm_release" "monitoring" {
  name       = "kube-prometheus-stack"
  namespace  = kubernetes_namespace_v1.monitoring.metadata[0].name

  repository = "https://prometheus-community.github.io/helm-charts"
  chart      = "kube-prometheus-stack"
  version    = "56.21.0"

  timeout          = 600
  create_namespace = false

  values = [
    yamlencode({
      grafana = {
        service = {
          type     = "NodePort"
          nodePort = 30300
        }
        envFromSecret = "smtp-credentials"
        "grafana.ini" = {
          smtp = {
            enabled      = true
            host         = "smtp.gmail.com:587"
            user         = "djsvkm60009220162@gmail.com"
            password     = "$__env{GF_SMTP_PASSWORD}"
            from_address = "djsvkm60009220162@gmail.com"
            from_name    = "Boutique Grafana Alerts"
          }
        }
      }

      prometheus = {
        service = {
          type     = "NodePort"
          nodePort = 30090
        }
      }

      alertmanager = {
        service = {
          type = "ClusterIP"
        }
        alertmanagerSpec = {
          secrets = ["smtp-credentials"]
        }
        config = {
          global = {
            resolve_timeout         = "5m"
            smtp_smarthost          = "smtp.gmail.com:587"
            smtp_from               = "djsvkm60009220162@gmail.com"
            smtp_auth_username      = "djsvkm60009220162@gmail.com"
            smtp_auth_password_file = "/etc/alertmanager/secrets/smtp-credentials/SMTP_PASSWORD"
            smtp_require_tls        = true
          }
          route = {
            group_by        = ["alertname", "namespace"]
            group_wait      = "30s"
            group_interval  = "5m"
            repeat_interval = "4h"
            receiver        = "gmail-alerts"
            routes = [
              {
                matchers = ["alertname =~ \"InfoInhibitor|Watchdog\""]
                receiver = "null"
              }
            ]
          }
          receivers = [
            {
              name = "null"
            },
            {
              name = "gmail-alerts"
              email_configs = [
                {
                  to            = "djsvkm60009220162@gmail.com"
                  send_resolved = true
                  headers = {
                    Subject = "[EKS Alert - {{ .Status | toUpper }}] {{ .GroupLabels.alertname }} ({{ .GroupLabels.namespace }})"
                  }
                  html = <<-HTML
                    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
                      <div style="background:{{ if eq .Status "firing" }}#dc2626{{ else }}#16a34a{{ end }};color:#ffffff;padding:16px 20px;">
                        <h2 style="margin:0;font-size:18px;">Kubernetes Alert: {{ .Status | toUpper }}</h2>
                      </div>
                      <div style="padding:20px;color:#1e293b;">
                        {{ range .Alerts }}
                        <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px;">
                          <tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Alert</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;"><strong>{{ .Labels.alertname }}</strong></td></tr>
                          <tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Severity</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;">{{ .Labels.severity | toUpper }}</td></tr>
                          <tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Namespace</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;">{{ .Labels.namespace }}</td></tr>
                          <tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Summary</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;">{{ .Annotations.summary }}</td></tr>
                          <tr><td style="padding:8px;color:#64748b;">Details</td><td style="padding:8px;">{{ .Annotations.description }}</td></tr>
                        </table>
                        {{ end }}
                      </div>
                      <div style="background:#f8fafc;padding:12px 20px;font-size:12px;color:#64748b;">Boutique Microservices • Prometheus Alertmanager</div>
                    </div>
                  HTML
                }
              ]
            }
          ]
        }
      }
    })
  ]

  depends_on = [
    kubernetes_namespace_v1.monitoring
  ]
}
