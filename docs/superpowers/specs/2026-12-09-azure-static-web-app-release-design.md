# Design: Azure Static Web Apps Release Pipeline

## Intent

Create a separate Azure DevOps release pipeline that runs only after the Create-artifacts pipeline succeeds on `main`, provisions or reconciles the Azure Static Web App with Terraform, and deploys the published ZIP.

## Goals and Constraints

- Use Azure Static Web Apps Free SKU for the static LikeC4 site.
- Consume the ZIP artifact from the existing Create-artifacts pipeline; do not rebuild the website in the release pipeline.
- Use the user's existing Azure Blob Storage for persistent Terraform state. Do not create a new state account.
- Keep Azure DevOps service connection, subscription, resource group, location, state container/key and Static Web App name configurable as variables/placeholders; no credentials or tokens in source control.
- Existing target resources must be imported into Terraform state before apply when not already tracked, avoiding duplicate resource creation.
- Do not add a separate deployment stage for a different environment or preview deployments.

## Approaches

- Add deployment to Create-artifacts: simplest, but combines artifact production and release concerns.
- Separate release pipeline triggered by Create-artifacts completion: chosen. It preserves the existing CI → artifact → release separation and uses pipeline resource traceability.
- Rebuild and deploy directly in a new pipeline: rejected because it duplicates build logic and bypasses the already-created ZIP.

## Design Decisions

- Add Terraform configuration for a resource group and a Free-tier `azurerm_static_web_app`, with configurable names/location and output for the default hostname.
- Configure the Terraform AzureRM backend using the existing Blob Storage account/container; authentication is provided by Azure DevOps service connection and environment variables, not committed secrets.
- The pipeline references the Create-artifacts pipeline as a pipeline resource with branch `main`; its completion trigger ensures deployment starts only after that pipeline succeeds.
- Download the `drmuellers-cloud-site` artifact, extract the ZIP, run Terraform init/plan/apply, then retrieve the Static Web App deployment token through Azure CLI and pass it only as a masked pipeline variable.
- Do not expose the deployment token as a Terraform output or commit it; provider-returned sensitive resource attributes may still be persisted in Terraform state, which must be protected by the existing Blob Storage access controls.
- Protect the managed resource group and Static Web App against destroy/replacement in Terraform.
- Install the pinned Terraform CLI release from HashiCorp's official release archive after validating its published SHA-256 checksum.
- Terraform state import for an already-existing app is a documented one-time bootstrap instruction and must not be hidden in an unconditional pipeline step.

## Open Configuration

Before enabling the pipeline, fill the marked placeholders with the actual Azure DevOps service connection name, subscription ID, existing Blob Storage account, container and state key, target resource group, region and desired globally unique Static Web App name. Add the deployment token as a secret variable if the chosen deployment command requires it. Confirm the existing blob container is initialized and accessible to the service connection.
