// Loads a source Opportunity with all reads in USER_MODE (object, field and sharing enforced).
public with sharing class DocGenRecordService {

    public class LineView {
        public Integer index;
        public String productCode;
        public String productName;
        public String description;
        public String quantityText;
        public String unitPriceText;
        public String discountText;
        public String lineTotalText;
        public Decimal lineTotal;
    }

    public class RecordView {
        public Id id;
        public String opportunityName;
        public String stageName;
        public Date closeDate;
        public String closeDateText;
        public String ownerName;
        public String accountName;
        public String accountStreet;
        public String accountCity;
        public String accountPostal;
        public String accountCountry;
        public String contactName;
        public String contactEmail;
        public String contactPhone;
        public List<LineView> lines = new List<LineView>();
        public Boolean hasLines;
        public Integer lineCount;
        public Decimal subtotal;
        public Decimal discountTotal;
        public Decimal total;
        public String subtotalText;
        public String discountTotalText;
        public String totalText;
        public Boolean showDiscountSection;
    }

    public static RecordView load(Id recordId) {
        if (recordId == null || recordId.getSObjectType() != Opportunity.SObjectType) {
            throw new DocGenContract.DocGenException(DocGenContract.ERR_BAD_REQUEST, 'recordId must be an Opportunity', false);
        }
        // Explicit read check, so a restricted record is distinguishable from a missing one.
        List<UserRecordAccess> access = [
            SELECT HasReadAccess FROM UserRecordAccess
            WHERE UserId = :UserInfo.getUserId() AND RecordId = :recordId
        ];
        if (!access.isEmpty() && !access[0].HasReadAccess) {
            throw new DocGenContract.DocGenException(DocGenContract.ERR_ACCESS_DENIED,
                'You don\'t have access to generate documents for this record.', false);
        }

        List<Opportunity> opps = [
            SELECT Id, Name, StageName, CloseDate, Owner.Name,
                Account.Name, Account.BillingStreet, Account.BillingCity, Account.BillingPostalCode, Account.BillingCountry
            FROM Opportunity
            WHERE Id = :recordId
            WITH USER_MODE
            LIMIT 1
        ];
        if (opps.isEmpty()) {
            throw new DocGenContract.DocGenException(DocGenContract.ERR_RECORD_NOT_FOUND, 'Record not found or not available to you.', false);
        }
        Opportunity o = opps[0];

        List<OpportunityContactRole> roles = [
            SELECT Contact.Name, Contact.Email, Contact.Phone
            FROM OpportunityContactRole
            WHERE OpportunityId = :recordId AND IsPrimary = true
            WITH USER_MODE
            LIMIT 1
        ];

        List<OpportunityLineItem> items = [
            SELECT ProductCode, Name, Description, Quantity, UnitPrice, Discount, SortOrder
            FROM OpportunityLineItem
            WHERE OpportunityId = :recordId
            WITH USER_MODE
            ORDER BY SortOrder, Name
        ];

        RecordView v = new RecordView();
        v.id = o.Id;
        v.opportunityName = o.Name;
        v.stageName = o.StageName;
        v.closeDate = o.CloseDate;
        v.closeDateText = o.CloseDate == null ? '' : DateTime.newInstance(o.CloseDate.year(), o.CloseDate.month(), o.CloseDate.day()).format('MMM d, yyyy');
        v.ownerName = o.Owner?.Name;
        v.accountName = o.Account?.Name;
        v.accountStreet = o.Account?.BillingStreet;
        v.accountCity = o.Account?.BillingCity;
        v.accountPostal = o.Account?.BillingPostalCode;
        v.accountCountry = o.Account?.BillingCountry;
        if (!roles.isEmpty()) {
            v.contactName = roles[0].Contact?.Name;
            v.contactEmail = roles[0].Contact?.Email;
            v.contactPhone = roles[0].Contact?.Phone;
        }

        Decimal subtotal = 0;
        Decimal discountTotal = 0;
        Integer index = 0;
        for (OpportunityLineItem li : items) {
            index++;
            Decimal qty = li.Quantity == null ? 0 : li.Quantity;
            Decimal unit = li.UnitPrice == null ? 0 : li.UnitPrice;
            Decimal pct = li.Discount == null ? 0 : li.Discount;
            Decimal gross = (qty * unit).setScale(2, RoundingMode.HALF_UP);
            Decimal discount = (gross * pct / 100).setScale(2, RoundingMode.HALF_UP);

            LineView l = new LineView();
            l.index = index;
            l.productCode = li.ProductCode;
            l.productName = li.Name;
            l.description = li.Description;
            l.quantityText = String.valueOf(qty.stripTrailingZeros());
            l.unitPriceText = DocGenContract.money(unit);
            l.discountText = String.valueOf(pct.stripTrailingZeros()) + '%';
            l.lineTotal = gross - discount;
            l.lineTotalText = DocGenContract.money(l.lineTotal);
            v.lines.add(l);

            subtotal += gross;
            discountTotal += discount;
        }

        v.lineCount = v.lines.size();
        v.hasLines = v.lineCount > 0;
        v.subtotal = subtotal;
        v.discountTotal = discountTotal;
        v.total = subtotal - discountTotal;
        v.subtotalText = DocGenContract.money(subtotal);
        v.discountTotalText = DocGenContract.money(discountTotal);
        v.totalText = DocGenContract.money(v.total);
        // Mapping decision D-07: the Salesforce adapter shows the discount section when any line has a discount.
        v.showDiscountSection = discountTotal > 0;
        return v;
    }

    public static void requireFields(RecordView v, DocGenContract.Template tpl) {
        List<String> missing = new List<String>();
        if (String.isBlank(v.opportunityName)) {
            missing.add('opportunity.name');
        }
        if (String.isBlank(v.accountName)) {
            missing.add('account.name');
        }
        if (tpl.requiresCloseDate && v.closeDate == null) {
            missing.add('opportunity.closeDate');
        }
        if (!missing.isEmpty()) {
            throw new DocGenContract.DocGenException(DocGenContract.ERR_MISSING_REQUIRED,
                'Missing required fields: ' + String.join(missing, ', '), false);
        }
    }
}
