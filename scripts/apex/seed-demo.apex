String demoPrefix = '[DocGen Demo] ';
String accountName = demoPrefix + 'Juniper & Finch Supply';
String sku = 'DOCGEN-DEMO-FLT-001';
List<Account> existingAccounts = [SELECT Id FROM Account WHERE Name = :accountName LIMIT 1];
Account customer = existingAccounts.isEmpty()
    ? new Account(Name = accountName, BillingCity = 'Sampleton', BillingState = 'PA')
    : existingAccounts[0];
if (customer.Id == null) {
    insert customer;
}

String lastName = 'O’Flynn';
List<Contact> contacts = [
    SELECT Id FROM Contact
    WHERE AccountId = :customer.Id AND LastName = :lastName
    LIMIT 1
];
if (contacts.isEmpty()) {
    insert new Contact(AccountId = customer.Id, FirstName = 'Casey', LastName = lastName,
        Email = 'casey@example.invalid');
}

List<Product2> products = [SELECT Id FROM Product2 WHERE ProductCode = :sku LIMIT 1];
Product2 product = products.isEmpty()
    ? new Product2(Name = 'Precision filter & mounting kit', ProductCode = sku, IsActive = true)
    : products[0];
if (product.Id == null) {
    insert product;
}

Pricebook2 standardBook = [SELECT Id, IsActive FROM Pricebook2 WHERE IsStandard = true LIMIT 1];
if (!standardBook.IsActive) {
    standardBook.IsActive = true;
    update standardBook;
}

List<PricebookEntry> entries = [
    SELECT Id, UnitPrice
    FROM PricebookEntry
    WHERE Pricebook2Id = :standardBook.Id AND Product2Id = :product.Id AND IsActive = true
    LIMIT 1
];
PricebookEntry entry = entries.isEmpty()
    ? new PricebookEntry(Pricebook2Id = standardBook.Id, Product2Id = product.Id,
        UnitPrice = 24.50, IsActive = true)
    : entries[0];
if (entry.Id == null) {
    insert entry;
}

String stageName = [
    SELECT MasterLabel FROM OpportunityStage WHERE IsActive = true AND IsClosed = false
    ORDER BY SortOrder LIMIT 1
].MasterLabel;
Map<String, Integer> fixtureSizes = new Map<String, Integer>{
    demoPrefix + 'No line items' => 0,
    demoPrefix + 'Single line item' => 1,
    demoPrefix + 'Pagination sample — a long opportunity name for wrapping' => 40
};
Set<String> fixtureNames = fixtureSizes.keySet();
Map<String, Opportunity> fixtures = new Map<String, Opportunity>();
for (Opportunity current : [
    SELECT Id, Name FROM Opportunity WHERE AccountId = :customer.Id AND Name IN :fixtureNames
]) {
    fixtures.put(current.Name, current);
}

List<Opportunity> newOpportunities = new List<Opportunity>();
for (String name : fixtureNames) {
    if (!fixtures.containsKey(name)) {
        Opportunity created = new Opportunity(Name = name, AccountId = customer.Id,
            Pricebook2Id = standardBook.Id, StageName = stageName, CloseDate = Date.newInstance(2027, 3, 31),
            Description = fixtureSizes.get(name) == 40 ? 'Include sample delivery terms & conditions.' : null);
        fixtures.put(name, created);
        newOpportunities.add(created);
    }
}
if (!newOpportunities.isEmpty()) {
    insert newOpportunities;
}

Set<Id> fixtureIds = new Set<Id>();
for (Opportunity fixture : fixtures.values()) {
    fixtureIds.add(fixture.Id);
}
Map<Id, Integer> lineCounts = new Map<Id, Integer>();
for (AggregateResult row : [
    SELECT OpportunityId fixtureId, COUNT(Id) lineCount
    FROM OpportunityLineItem WHERE OpportunityId IN :fixtureIds GROUP BY OpportunityId
]) {
    lineCounts.put((Id) row.get('fixtureId'), (Integer) row.get('lineCount'));
}
List<OpportunityLineItem> newLines = new List<OpportunityLineItem>();
for (String name : fixtureNames) {
    Id opportunityId = fixtures.get(name).Id;
    Integer existingCount = lineCounts.containsKey(opportunityId) ? lineCounts.get(opportunityId) : 0;
    for (Integer i = existingCount; i < fixtureSizes.get(name); i++) {
        newLines.add(new OpportunityLineItem(OpportunityId = opportunityId, PricebookEntryId = entry.Id,
            Quantity = Math.mod(i, 5) + 1, UnitPrice = entry.UnitPrice,
            Description = 'Sample line ' + String.valueOf(i + 1) + ' — installation & mounting'));
    }
}
if (!newLines.isEmpty()) {
    insert newLines;
}
System.debug(LoggingLevel.INFO, 'Document-generation sample fixtures are ready: 0, 1, and 40 line items.');
