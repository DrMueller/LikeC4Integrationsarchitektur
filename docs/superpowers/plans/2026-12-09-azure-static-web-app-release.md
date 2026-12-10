# Azure Static Web Apps Release Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a separate Azure DevOps release pipeline that provisions/reconciles a Free Azure Static Web App with Terraform and deploys the Create-artifacts ZIP after that pipeline succeeds on `main`.

**Architecture:** Add Terraform files with an Azure Blob backend configured from pipeline variables, a Static Web App Free resource, and a hostname output. Add a release pipeline that consumes the existing artifact pipeline resource, initializes/applies Terraform, extracts the artifact and deploys the static files. Existing-resource import remains a documented manual bootstrap step.

**Tech Stack:** Azure DevOps YAML, Terraform, AzureRM provider, Azure Static Web Apps Free, existing Azure Blob Storage.

**Spec:** `docs/superpowers/specs/2026-12-09-azure-static-web-app-release-design.md`

## Global Constraints

- Use Azure Static Web Apps Free SKU.
- Consume the ZIP artifact from Create-artifacts; do not rebuild the website in the release pipeline.
- Use the user's existing Azure Blob Storage for persistent Terraform state.
- Keep service connection, subscription, resource group, location, backend and app name configurable; never commit secrets.
- Import an existing target app into Terraform state before apply when applicable.
- Trigger only after successful Create-artifacts pipeline completion on `main`.

## Review Focus

- Release pipeline runs before artifact generation or from a non-main source; inspect the pipeline resource trigger and branch filter.
- Artifact path does not match the Create-artifacts ZIP; verify pipeline alias, artifact name and downloaded path.
- Existing target Static Web App is recreated or duplicated; verify Terraform import guidance and do not add destructive commands.
- State or deployment credentials are exposed; verify secrets are pipeline variables/service connection inputs and absent from tracked Terraform files.
- ZIP extraction/deployment puts an extra directory level in the site root; verify archive root handling and deployment source path.

---

### Task 1: Add Terraform Static Web App configuration

**Files:**
- Create: `infra/terraform/main.tf`
- Create: `infra/terraform/variables.tf`
- Create: `infra/terraform/outputs.tf`
- Create: `infra/terraform/README.md`

**Interfaces:**
- Consumes: Azure DevOps Terraform variables and existing Blob backend values.
- Produces: a Free Static Web App resource, configurable resource group/location/name, a persistent azurerm backend and default hostname output.

- [ ] Define Terraform and AzureRM provider constraints and an `azurerm` backend with placeholder backend settings supplied at `terraform init` time.
- [ ] Define configurable subscription, resource group, location and Static Web App name; create the resource group and Static Web App with Free tier/size and `prevent_destroy` protection.
- [ ] Output the Static Web App default hostname.
- [ ] Document required variables, existing-resource import command, existing Blob backend values and secret handling.
- [ ] Run `terraform fmt -check` if Terraform is installed; otherwise inspect formatting manually and record the tooling limitation.

### Task 2: Add the artifact-triggered release pipeline

**Files:**
- Create: `pipelines/release-static-web-app.yml`

**Interfaces:**
- Consumes: the `drmuellers-cloud-site` artifact from the Create-artifacts pipeline resource and Terraform config from Task 1.
- Produces: successful pipeline-completion trigger restricted to `main`, Terraform reconciliation and ZIP deployment.

- [ ] Disable CI/PR triggers and declare the Create-artifacts pipeline resource with a clearly marked exact-name placeholder and `main` completion trigger.
- [ ] Add Azure CLI setup using an Azure DevOps service connection placeholder; install the pinned Terraform CLI from HashiCorp's official archive after checking SHA-256; install the Static Web Apps CLI extension; download the exact `drmuellers-cloud-site` artifact.
- [ ] Initialize Terraform using existing backend variables, then run `terraform validate`, `terraform plan` and `terraform apply -auto-approve` with normal failure propagation.
- [ ] Retrieve the deployment token from Azure CLI only after apply, mask it as a pipeline variable, then extract the ZIP and deploy its static contents without exposing the token as a Terraform output; ensure docs warn that provider-returned sensitive attributes can still be present in state.
- [ ] Verify YAML order, trigger, artifact paths, variable references and absence of embedded credentials or destructive cleanup steps.
- [ ] Run `npm run check` to ensure pipeline and Terraform documentation changes did not affect the model project.
