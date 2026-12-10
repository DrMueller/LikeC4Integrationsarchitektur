# Azure Static Web App Terraform

This configuration creates a resource group and an Azure Static Web App using the Free tier. Terraform state is stored in the existing Azure Blob Storage backend; the pipeline supplies backend settings at `terraform init` time.

## Azure DevOps configuration

Create an Azure Resource Manager service connection using workload identity federation. Give its identity the required Azure resource-management permissions for the target resource group/subscription and `Storage Blob Data Contributor` on the existing state container. Configure these pipeline variables:

- Replace `<AZURE_SERVICE_CONNECTION_NAME>` in `pipelines/release-static-web-app.yml` with the exact Azure DevOps service connection name.
- Set pipeline variable `terraformVersion` to the approved Terraform CLI release if changing the checked-in default.
- `AZURE_SUBSCRIPTION_ID`: subscription ID containing the target resources and state storage.
- `AZURE_RESOURCE_GROUP`: resource group for the site.
- `AZURE_LOCATION`: supported Azure region for the Static Web App.
- `AZURE_STATIC_WEB_APP_NAME`: globally unique Static Web App name.
- `SWA_DEPLOYMENT_TOKEN` is created as a secret pipeline variable at runtime; do not define or store a copy in the repository.
- `TFSTATE_RESOURCE_GROUP`: resource group containing the existing state storage account.
- `TFSTATE_STORAGE_ACCOUNT`: existing storage account name.
- `TFSTATE_CONTAINER`: existing private blob container.
- `TFSTATE_KEY`: state blob name, for example `drmuellers-cloud.tfstate`.
- Replace `<CREATE_ARTIFACTS_PIPELINE_NAME>` in `pipelines/release-static-web-app.yml` with the exact Azure DevOps name of the Create-artifacts pipeline.

The release pipeline uses OIDC from the service connection. AzureCLI@2 supplies the service-connection ID; the job maps the Azure DevOps OAuth token and OIDC request URI into Terraform's supported environment variables. The service connection also needs permission to read the Static Web App deployment secrets and manage the target resource group. After Terraform applies, Azure CLI retrieves the deployment token and passes it to the deploy task only as a masked pipeline variable; it is not declared as a Terraform output or committed to source control. The AzureRM provider may still persist provider-returned sensitive resource attributes in Terraform state, so tightly restrict access to the state container and pipeline logs. The pipeline installs the Azure CLI `staticwebapp` extension before querying and deploying the app.

Configure the Azure Resource Manager service connection with workload identity federation. Add the values above as pipeline variables, and ensure the service connection's federated credential trusts this Azure DevOps project and release pipeline. The AzureCLI@2 task provides the OIDC request context and service connection ID to Terraform. The backend uses Entra ID data-plane access, so assign `Storage Blob Data Contributor` on the existing state container (and the required management-plane read access if using a storage account in another resource group).

## First run and existing resources

The release pipeline checks Azure before importing the configured resource group and Static Web App into the selected Terraform state. This makes later `plan` and `apply` runs idempotent instead of attempting to create duplicate resources. Both resources have Terraform `prevent_destroy` protection: unexpected replacement plans fail instead of deleting the existing deployment. Before the first run, verify the configured resource group and Static Web App names identify only the resources intended for this project. The service connection needs permission to read these resources, manage the target resource group, and access the existing state container.

## Import existing resources before the first apply

Terraform must own existing resources in its state before it can manage them. First initialize the backend with the same backend settings used by the release pipeline, then import existing resources:

```bash
terraform init \
  -backend-config="resource_group_name=$TFSTATE_RESOURCE_GROUP" \
  -backend-config="storage_account_name=$TFSTATE_STORAGE_ACCOUNT" \
  -backend-config="container_name=$TFSTATE_CONTAINER" \
  -backend-config="key=$TFSTATE_KEY" \
  -backend-config="use_azuread_auth=true" \
  -backend-config="use_oidc=true" \
  -backend-config="tenant_id=$ARM_TENANT_ID" \
  -backend-config="client_id=$ARM_CLIENT_ID" \
  -backend-config="subscription_id=$AZURE_SUBSCRIPTION_ID" \
  -backend-config="oidc_azure_service_connection_id=$ARM_OIDC_AZURE_SERVICE_CONNECTION_ID"

terraform import azurerm_resource_group.site \
  "/subscriptions/$AZURE_SUBSCRIPTION_ID/resourceGroups/$AZURE_RESOURCE_GROUP"

terraform import azurerm_static_web_app.site \
  "/subscriptions/$AZURE_SUBSCRIPTION_ID/resourceGroups/$AZURE_RESOURCE_GROUP/providers/Microsoft.Web/staticSites/$AZURE_STATIC_WEB_APP_NAME"
```

Do not run imports on every release. They are a one-time bootstrap action per state key. Review `terraform plan` before the first pipeline apply to confirm it will not replace the existing site or resource group.
