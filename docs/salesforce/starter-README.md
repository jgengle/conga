# Salesforce document-generation scratch starter

Extract this starter into the local project folder. It includes a Salesforce DX project descriptor, a Developer scratch-org definition, and sample-data seeding for a new scratch org. The overnight build brief supplies the app implementation requirements.

Install the Salesforce CLI, enable Dev Hub in a dedicated Developer Edition, and sign in with the browser flow. Run these commands from the extracted project directory.

```bash
sf org login web --alias DocGen-DevHub
sf org create scratch --target-dev-hub DocGen-DevHub --definition-file config/project-scratch-def.json --alias DocGen-Scratch --duration-days 7 --wait 15
sf apex run --file scripts/apex/seed-demo.apex --target-org DocGen-Scratch
sf data query --target-org DocGen-Scratch --query "SELECT Name, (SELECT Id, Quantity, UnitPrice FROM OpportunityLineItems) FROM Opportunity WHERE Name LIKE '[DocGen Demo]%' ORDER BY Name"
sf org open --target-org DocGen-Scratch
```

Use the seed script on the new scratch org only. It inserts three fictional Opportunities with 0, 1, and 40 line items. On rerun it leaves the existing demo records in place and fills missing line items by count. Once the app is built, deploy it using the command in the brief. The starter contains setup and seed files.
