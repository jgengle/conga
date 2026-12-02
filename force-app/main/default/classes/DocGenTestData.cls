// Synthetic scenario for Apex tests: one Opportunity with 0, 1 and 40 line items. No real data.
@IsTest
public class DocGenTestData {

    public class Scenario {
        public Id zeroLinesOpp;
        public Id oneLineOpp;
        public Id fortyLinesOpp;
        public Id accountId;
    }

    public static Scenario build() {
        Account acct = new Account(Name = '[DocGen Demo] Juniper & Finch Supply', BillingCity = 'Sampleton', BillingState = 'PA');
        insert acct;

        Contact con = new Contact(AccountId = acct.Id, FirstName = 'Casey', LastName = 'O’Flynn', Email = 'casey@example.invalid');
        insert con;

        Product2 prod = new Product2(Name = 'Precision filter & mounting kit', ProductCode = 'DOCGEN-DEMO-FLT-001', IsActive = true);
        insert prod;

        Id stdBook = Test.getStandardPricebookId();
        PricebookEntry entry = new PricebookEntry(Pricebook2Id = stdBook, Product2Id = prod.Id, UnitPrice = 24.50, IsActive = true);
        insert entry;

        Scenario s = new Scenario();
        s.accountId = acct.Id;
        s.zeroLinesOpp = newOpp(acct.Id, con.Id, stdBook, '[DocGen Demo] No line items');
        s.oneLineOpp = newOpp(acct.Id, con.Id, stdBook, '[DocGen Demo] Single line item');
        s.fortyLinesOpp = newOpp(acct.Id, con.Id, stdBook, '[DocGen Demo] Pagination sample — a long opportunity name for wrapping');

        addLines(s.oneLineOpp, entry.Id, 1);
        addLines(s.fortyLinesOpp, entry.Id, 40);
        return s;
    }

    private static Id newOpp(Id accountId, Id contactId, Id pricebookId, String name) {
        Opportunity o = new Opportunity(Name = name, AccountId = accountId, Pricebook2Id = pricebookId,
            StageName = 'Prospecting', CloseDate = Date.newInstance(2027, 3, 31));
        insert o;
        insert new OpportunityContactRole(OpportunityId = o.Id, ContactId = contactId, IsPrimary = true, Role = 'Decision Maker');
        return o.Id;
    }

    private static void addLines(Id oppId, Id entryId, Integer count) {
        List<OpportunityLineItem> lines = new List<OpportunityLineItem>();
        for (Integer i = 0; i < count; i++) {
            lines.add(new OpportunityLineItem(OpportunityId = oppId, PricebookEntryId = entryId,
                Quantity = Math.mod(i, 5) + 1, UnitPrice = 24.50, Discount = (Math.mod(i, 4) == 0 ? 10 : 0),
                Description = 'Sample line ' + String.valueOf(i + 1) + ' — installation & mounting'));
        }
        insert lines;
    }
}
