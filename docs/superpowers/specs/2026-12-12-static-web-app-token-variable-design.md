# Static Web App Token Variable Design

## Intent

Deploy the built static site to an Azure Static Web App that is created and managed manually, avoiding Terraform and Azure Resource Manager role assignments in the release pipeline.

## Goals

- Keep downloading and extracting the existing `drmuellers-cloud-site` pipeline artifact.
- Deploy it with `AzureStaticWebApp@0` using a secret `SWA_DEPLOYMENT_TOKEN` pipeline variable.
- Remove Terraform installation, backend initialization, imports, plan/apply, and Azure CLI token retrieval from the release pipeline.

## Non-goals

- Create, update, or manage the Static Web App or its Terraform state from this pipeline.
- Change the CI or artifact-producing pipelines.
- Change the site build or deployment artifact format.

## Approaches

- Store the Static Web App deployment token as an Azure DevOps secret pipeline variable: selected because the app is manually managed and this removes the blocked Azure resource-management permissions from release.
- Retrieve the deployment token at runtime through Azure CLI: rejected because it retains a dependency on an Azure service connection with permission to read the app's deployment secret.

## Constraints and Implementation Choices

- Configure `SWA_DEPLOYMENT_TOKEN` as a secret variable in Azure DevOps; do not commit the token.
- Keep artifact resource alias `createArtifacts`, artifact name `drmuellers-cloud-site`, ZIP extraction, and `AzureStaticWebApp@0` deployment inputs.
- The pipeline will no longer require Terraform tasks, AzureCLI tasks, or the `TerraformConnection2` service connection.
