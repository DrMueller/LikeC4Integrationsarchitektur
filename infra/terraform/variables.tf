variable "subscription_id" {
  description = "Azure subscription containing the resource group, app, and Terraform state storage."
  type        = string
}

variable "resource_group_name" {
  description = "Resource group to manage for the static site. Import it first if it already exists."
  type        = string
}

variable "location" {
  description = "Azure region for the resource group and Static Web App."
  type        = string
}

variable "static_web_app_name" {
  description = "Globally unique Azure Static Web App name. Import the app first if it already exists."
  type        = string
}
