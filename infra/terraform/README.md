# Azure Static Web App Terraform

This configuration creates a resource group and an Azure Static Web App using the Free tier. Terraform state is stored in the existing Azure Blob Storage backend; the pipeline supplies backend settings at `terraform init` time.

## Azure DevOps configuration

Create an Azure Resource Manager service connection using workload identity federation. Give its identity the required Azure resource-management permissions for the target resource group/subscription and `Storage Blob Data Contributor` on the existing state container. Configure these pipeline variables:

- The release pipeline uses the Azure DevOps service connection `TerraformConnection2` in `pipelines/Release.yml` for Terraform init, plan, apply, and Azure CLI operations.
- Set pipeline variable `terraformVersion` to the approved Terraform CLI release if changing the checked-in default.
- `AZURE_SUBSCRIPTION_ID`: subscription ID containing the target resources and state storage.
- `AZURE_RESOURCE_GROUP`: resource group for the site.
- `AZURE_LOCATION`: supported Azure region for the Static Web App.
- `AZURE_STATIC_WEB_APP_NAME`: globally unique Static Web App name.
- `SWA_DEPLOYMENT_TOKEN` is created as a secret pipeline variable at runtime; do not define or store a copy in the repository.
- Terraform state uses resource group `Matthias`, storage account `terraformstuff`, container `terraformstuffblob`, and key `tf/terraform.tfstate`, configured as inputs to the native Terraform init task.
- The release pipeline downloads artifact `drmuellers-cloud-site` from pipeline `02-LikeC4Integrationsarchitektur-Create-Artifacts`.

The release pipeline uses the native `TerraformTaskV2@2` tasks for `init`, `validate`, `plan`, and `apply`, with the service connection assigned to the backend and provider. `AzureCLI@2` is used for idempotent imports and Static Web App operations; for imports, it maps the Azure DevOps OAuth token, OIDC request URI, and service-connection ID into Terraform's supported environment variables. The service connection also needs permission to read the Static Web App deployment secrets and manage the target resource group. After Terraform applies, Azure CLI retrieves the deployment token and passes it to the deploy task only as a masked pipeline variable; it is not declared as a Terraform output or committed to source control. The AzureRM provider may still persist provider-returned sensitive resource attributes in Terraform state, so tightly restrict access to the state container and pipeline logs. The pipeline installs the Azure CLI `staticwebapp` extension before querying and deploying the app.

Configure the Azure Resource Manager service connection with workload identity federation. Add the values above as pipeline variables, and ensure the service connection's federated credential trusts this Azure DevOps project and release pipeline. The AzureCLI@2 task provides the OIDC request context and service connection ID to Terraform. The backend uses Entra ID data-plane access, so assign `Storage Blob Data Contributor` on the existing state container (and the required management-plane read access if using a storage account in another resource group).

## First run and existing resources

The release pipeline checks Azure before importing the configured resource group and Static Web App into the selected Terraform state. This makes later `plan` and `apply` runs idempotent instead of attempting to create duplicate resources. Both resources have Terraform `prevent_destroy` protection: unexpected replacement plans fail instead of deleting the existing deployment. Before the first run, verify the configured resource group and Static Web App names identify only the resources intended for this project. The service connection needs permission to read these resources, manage the target resource group, and access the existing state container.

## Import existing resources before the first apply

Terraform must own existing resources in its state before it can manage them. First initialize the backend with the same backend settings used by the release pipeline, then import existing resources:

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
