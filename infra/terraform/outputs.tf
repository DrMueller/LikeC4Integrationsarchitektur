output "default_hostname" {
  description = "Default hostname of the deployed Azure Static Web App."
  value       = azurerm_static_web_app.site.default_host_name
}
