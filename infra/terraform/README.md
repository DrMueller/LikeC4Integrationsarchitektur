# Azure Static Web App Terraform

This configuration creates a resource group and an Azure Static Web App using the Free tier. Terraform state is stored in the existing Azure Blob Storage backend; the pipeline supplies backend settings at `terraform init` time.

## Azure DevOps deployment

The Static Web App is provisioned and managed manually. The release pipeline only downloads the `drmuellers-cloud-site` artifact, extracts it, and deploys it with `AzureStaticWebApp@0`; Terraform and Azure Resource Manager service connections are not used by that pipeline.

Create a secret pipeline variable named `SWA_DEPLOYMENT_TOKEN` containing the deployment token for the existing Static Web App. Do not commit the token or store it in Terraform state. Rotate the pipeline variable whenever the Static Web App deployment token is regenerated.

The release pipeline also references the pipeline named `02-LikeC4Integrationsarchitektur-Create-Artifacts`, which publishes the `drmuellers-cloud-site` artifact. Ensure that this exact pipeline name and artifact exist in Azure DevOps.

Terraform remains available for explicitly requested infrastructure management outside the release pipeline. Its backend uses resource group `Matthias`, storage account `terraformstuff`, container `terraformstuffblob`, and key `tf/terraform.tfstate`. The identity used for manual Terraform operations needs the appropriate Azure resource permissions and `Storage Blob Data Contributor` on the state container. Terraform can store sensitive provider attributes in state, so restrict access to the state container.

## Optional Terraform management

Terraform is no longer part of the release pipeline. If you choose to manage the manually provisioned resource group or Static Web App with Terraform, first initialize the backend and import the existing resources as described below. Both resources have Terraform `prevent_destroy` protection, but review the plan carefully before applying any manual Terraform changes.

## Import existing resources before the first apply

Terraform must own existing resources in its state before it can manage them. Initialize the backend with the settings listed above, then import existing resources:

```bash
terraform init \
  -backend-config="resource_group_name=Matthias" \
  -backend-config="storage_account_name=terraformstuff" \
  -backend-config="container_name=terraformstuffblob" \
  -backend-config="key=tf/terraform.tfstate" \
  -backend-config="use_azuread_auth=true" \
  -backend-config="use_oidc=true" \
  -backend-config="tenant_id=$ARM_TENANT_ID" \
  -backend-config="client_id=$ARM_CLIENT_ID" \
  -backend-config="subscription_id=$AZURE_SUBSCRIPTION_ID" \
  -backend-config="ado_pipeline_service_connection_id=$ARM_ADO_PIPELINE_SERVICE_CONNECTION_ID"

terraform import azurerm_resource_group.site \
  "/subscriptions/$AZURE_SUBSCRIPTION_ID/resourceGroups/$AZURE_RESOURCE_GROUP"

terraform import azurerm_static_web_app.site \
  "/subscriptions/$AZURE_SUBSCRIPTION_ID/resourceGroups/$AZURE_RESOURCE_GROUP/providers/Microsoft.Web/staticSites/$AZURE_STATIC_WEB_APP_NAME"
```

Do not run imports on every release. They are a one-time bootstrap action per state key. Review `terraform plan` before the first pipeline apply to confirm it will not replace the existing site or resource group.
