/**
 * The held-out eval set: 8 synthetic contracts written AFTER the prompts were tuned on the first 10
 * (evals/contracts.ts), so they are a fairer test. Everything here is invented.
 *
 * What is different from the first set:
 *  - Risks are subtler: a cap that does not apply to one side, a renewal window that makes notice
 *    useless, a licence that is "only" a licence, an indemnity that covers the other side's own fault.
 *  - Five contract types the first set did not have (employment, NDA, SaaS, supply, subcontract,
 *    influencer, membership, consulting).
 *  - Look-alikes: "consulting-fair" is clean but uses the same words as the risky ones (auto-renewal
 *    with a reminder, a mutual cap with carve-outs, a mutual indemnity, insurance). Any flag there is
 *    a false alarm, and the point is to measure how often the checklist cries wolf.
 *  - Focus areas: liability, indemnity and insurance; term, renewal and termination; governing law
 *    and disputes.
 *
 * Anchors are phrases that occur exactly once in the contract. Build with evals/build-heldout.ts.
 */
import type { Entry, FlagCategory } from "./library";
import type { Spec } from "./contracts";
import type { Severity } from "../src/lib/ui/labels";

const r = (category: FlagCategory, severity: Severity, anchor: string) => ({ category, severity, anchor });
const c = (entry: Entry) => ({ custom: entry });

export const HELDOUT: Spec[] = [
  {
    id: "employment-subtle",
    title: "EMPLOYMENT AGREEMENT",
    kind: "employment",
    layout: "numbered",
    parties: ["Kestrel Logistics Ltd", "Taylor Example"],
    entries: [
      c({ heading: "POSITION", text: "The Employee will work as a warehouse coordinator at the Employer's depot at 8 Depot Road, Examplia City. The first 3 months are a probation period." }),
      c({ heading: "PAY", text: "The Employee will be paid USD 4,200 a month, on the last working day of each month. The monthly pay covers all hours worked, however many, and no overtime is payable.", risk: r("one_sided_terms", "medium", "covers all hours worked, however many"), facts: ["4,200"] }),
      c({ heading: "BONUS", text: "The Employer may pay a discretionary bonus of up to 15% of annual pay. An Employee who is not employed on the payment date receives no bonus.", arguable: "discretionary bonus" }),
      c({ heading: "NOTICE", text: "The Employer may end this Agreement by giving 14 days notice. The Employee must give 90 days notice, and an Employee who leaves earlier forfeits the final month's salary.", risk: r("penalty", "high", "forfeits the final month's salary"), facts: ["14 days", "90 days"] }),
      c({ heading: "INVENTIONS", text: "Everything the Employee invents or writes while employed belongs to the Employer, including work made in the Employee's own time and with the Employee's own equipment, and whether or not it relates to the Employer's business.", risk: r("ip_assignment", "high", "made in the Employee's own time") }),
      c({ heading: "TRAINING COSTS", text: "If the Employee leaves within 3 years of starting, the Employee must repay the full cost of any training the Employer has paid for, up to USD 6,000, with no reduction for time served.", risk: r("penalty", "medium", "repay the full cost of any training"), facts: ["6,000"] }),
      c({ heading: "OTHER WORK", text: "For 12 months after leaving, the Employee may not work for any business that competes with the Employer in any country where the Employer has a customer.", risk: r("non_compete", "high", "any country where the Employer has a customer"), facts: ["12 months"] }),
      c({ heading: "CONFIDENTIALITY", text: "The Employee will keep the Employer's confidential business information private during employment and for 2 years afterwards." }),
      c({ heading: "LEAVE", text: "The Employee is entitled to 22 working days of paid leave each year, plus public holidays.", facts: ["22 working days"] }),
      c({ heading: "GOVERNING LAW", text: "This Agreement is governed by the laws of the fictional Republic of Examplia, and the courts of Examplia can hear any dispute." }),
    ],
    qa: [
      { question: "How much notice does the Employee have to give to resign?", answerable: true, anchor: "The Employee must give 90 days notice", mustMention: ["90 days"] },
      { question: "Does the Employer provide a company car?", answerable: false },
    ],
  },
  {
    id: "nda-oneway",
    title: "MUTUAL CONFIDENTIALITY AGREEMENT",
    kind: "nda",
    layout: "section",
    parties: ["Dunmore Analytics Ltd", "Ellis Sample Ltd"],
    entries: [
      c({ heading: "PURPOSE", text: "The parties wish to discuss a possible joint project. They will share information for that purpose only." }),
      c({ heading: "WHAT IS CONFIDENTIAL", text: "Confidential Information means information disclosed by the Disclosing Party that is marked or described as confidential, and information the Receiving Party learns about the Disclosing Party's business by any other means.", arguable: "by any other means" }),
      c({ heading: "DUTIES", text: "The Receiving Party will use the information only for the purpose and will not share it with anyone else. The Receiving Party's duties never expire.", risk: r("one_sided_terms", "medium", "duties never expire") }),
      c({ heading: "REMEDIES", text: "If the Receiving Party breaches this agreement it must pay USD 250,000 for each breach, whether or not the Disclosing Party has suffered any loss.", risk: r("penalty", "high", "USD 250,000 for each breach"), facts: ["250,000"] }),
      c({ heading: "THIRD PARTIES", text: "The Receiving Party will cover the Disclosing Party against all losses arising from any disclosure of the information, even if the third party obtained it without fault on the part of the Receiving Party.", risk: r("indemnity", "high", "obtained it without fault on the part of the Receiving Party") }),
      c({ heading: "NO WARRANTY", text: "The Disclosing Party gives no warranty that its information is accurate or complete.", arguable: "no warranty" }),
      c({ heading: "STAFF", text: "For 5 years after this agreement ends, the Receiving Party will not hire or work with any person who worked for the Disclosing Party.", risk: r("non_compete", "medium", "For 5 years after this agreement ends"), facts: ["5 years"] }),
      c({ heading: "RETURN", text: "On request, the Receiving Party will return or destroy the information within 14 days.", facts: ["14 days"] }),
      c({ heading: "DISPUTES", text: "This agreement is governed by the laws of the fictional Republic of Examplia. Only the courts of the Disclosing Party's home city may hear a dispute, and the Receiving Party waives any objection to that venue.", risk: r("dispute_resolution", "medium", "waives any objection to that venue") }),
    ],
    qa: [
      { question: "How quickly must information be returned when asked?", answerable: true, anchor: "within 14 days", mustMention: ["14 days"] },
      { question: "Can either party share the information with its auditors?", answerable: false },
    ],
  },
  {
    id: "saas-trap",
    title: "SOFTWARE SUBSCRIPTION AGREEMENT",
    kind: "saas",
    layout: "article",
    parties: ["Quillon Cloud Ltd", "Marlow Dental Ltd"],
    entries: [
      c({ heading: "SERVICE", text: "The Provider will give the Customer access to its appointment software for up to 15 staff users." }),
      c({ heading: "FEES", text: "The Customer will pay USD 2,400 a month, invoiced monthly and payable within 30 days.", facts: ["2,400", "30 days"] }),
      c({ heading: "TERM", text: "The initial term is 36 months from 1 October 2026. It then renews for successive 12 month periods. Notice of non-renewal is only effective if it is given between 90 and 60 days before the term ends, and notice given outside that window has no effect.", risk: r("auto_renewal", "high", "notice given outside that window has no effect"), facts: ["36 months", "1 October 2026"] }),
      c({ heading: "PRICE CHANGES", text: "At each renewal the Provider may raise the fees by the annual inflation rate plus 10 percentage points.", risk: r("payment_terms", "medium", "plus 10 percentage points") }),
      c({ heading: "ENDING EARLY", text: "The Provider may end this agreement for convenience on 30 days notice. If the Customer ends it before the term is over, for any reason, the Customer must pay all fees for the remainder of the term.", risk: r("penalty", "high", "pay all fees for the remainder of the term") }),
      c({ heading: "SERVICE LEVELS", text: "The Provider aims for 99.5% uptime. If it falls short, the Customer's sole remedy is a credit of up to 5% of that month's fee.", arguable: "sole remedy" }),
      c({ heading: "LIABILITY", text: "The Provider's total liability is limited to the fees paid in the 3 months before the claim. This limit does not apply to the Customer.", risk: r("liability", "high", "This limit does not apply to the Customer") }),
      c({ heading: "INDEMNITY", text: "The Customer will cover the Provider against all claims arising from the Customer's use of the service, including claims caused by the Provider's own errors. The Provider will cover the Customer against claims that the software infringes a third party's copyright.", risk: r("indemnity", "high", "including claims caused by the Provider's own errors") }),
      c({ heading: "INSURANCE", text: "The Customer must hold cyber liability insurance of at least USD 5,000,000 throughout the term, naming the Provider as an insured party.", risk: r("other", "medium", "at least USD 5,000,000"), facts: ["5,000,000"] }),
      c({ heading: "DISPUTES", text: "This agreement is governed by the laws of the fictional Republic of Examplia. Any claim by the Customer must be brought within 6 months of the event it relates to, or it is lost.", risk: r("dispute_resolution", "medium", "within 6 months of the event it relates to") }),
    ],
    qa: [
      { question: "How many staff users does the subscription cover?", answerable: true, anchor: "up to 15 staff users", mustMention: ["15"] },
      { question: "Does the Provider offer on-site training?", answerable: false },
    ],
  },
  {
    id: "supply-onesided",
    title: "SUPPLY AGREEMENT",
    kind: "supply",
    layout: "numbered",
    parties: ["Fenwick Foods Ltd", "Redwood Components Ltd"],
    entries: [
      c({ heading: "GOODS", text: "The Supplier will supply the packaging components listed in Schedule 1 in the quantities ordered by the Buyer." }),
      c({ heading: "PRICE", text: "The prices are those in Schedule 1. The Buyer may reduce the prices by up to 5% each quarter if it considers market prices have fallen. The Supplier may not increase them.", risk: r("one_sided_terms", "medium", "may reduce the prices by up to 5% each quarter"), facts: ["5%"] }),
      c({ heading: "PAYMENT", text: "The Supplier will invoice on delivery. The Buyer will pay within 90 days of the Buyer accepting them, and the Buyer decides when the goods are accepted.", risk: r("payment_terms", "medium", "within 90 days of the Buyer accepting them"), facts: ["90 days"] }),
      c({ heading: "EXCLUSIVITY", text: "During this agreement the Supplier may not sell similar goods to any other buyer in Examplia.", risk: r("non_compete", "medium", "may not sell similar goods to any other buyer") }),
      c({ heading: "WARRANTY", text: "The Supplier warrants the goods for 5 years. If a defect appears, the Supplier will replace the goods and pay all of the Buyer's losses, including the Buyer's lost profits.", risk: r("liability", "high", "including the Buyer's lost profits"), facts: ["5 years"] }),
      c({ heading: "INDIRECT LOSS", text: "Neither party is liable to the other for loss of profit or other indirect loss, except in cases of fraud.", arguable: "indirect loss" }),
      c({ heading: "IP CLAIMS", text: "Each party will cover the other against third party claims that its materials infringe intellectual property rights, to the extent the claim is caused by that party's own materials." }),
      c({ heading: "INSURANCE", text: "The Supplier will hold product liability insurance of USD 2,000,000.", arguable: "product liability insurance", facts: ["2,000,000"] }),
      c({ heading: "ENDING", text: "The Buyer may end this agreement for any reason on 7 days notice. The Supplier may end it for any reason on 12 months notice.", risk: r("unilateral_termination", "high", "for any reason on 7 days notice"), facts: ["7 days", "12 months"] }),
      c({ heading: "GOVERNING LAW", text: "This agreement is governed by the laws of the fictional Republic of Examplia. The parties will try mediation before going to court." }),
    ],
    qa: [
      { question: "How long does the Supplier warrant the goods for?", answerable: true, anchor: "warrants the goods for 5 years", mustMention: ["5 years"] },
      { question: "Who pays for shipping?", answerable: false },
    ],
  },
  {
    id: "consulting-fair",
    title: "CONSULTING AGREEMENT",
    kind: "consulting",
    layout: "section",
    parties: ["Ashgrove Partners Ltd", "Morgan Sample"],
    entries: [
      c({ heading: "SERVICES", text: "The Consultant will advise the Client on its warehouse layout, as described in Schedule A. Changes to the scope must be agreed in writing and priced first." }),
      c({ heading: "FEES", text: "The Client will pay a fixed fee of USD 12,000, in four equal instalments of USD 3,000, each due within 30 days of invoice. Late payments carry interest at 1% a month.", facts: ["12,000", "3,000", "30 days"] }),
      c({ heading: "TERM", text: "This agreement lasts 12 months from 1 June 2026 and then renews for further 12 month periods. The Client will send a reminder at least 60 days before each renewal, and either party can stop the renewal by giving 30 days notice at any time before it.", facts: ["12 months", "1 June 2026", "30 days"] }),
      c({ heading: "ENDING", text: "Either party may end this agreement for any reason by giving 30 days written notice. The Client will pay for all work done up to the end date." }),
      c({ heading: "OWNERSHIP", text: "The Client owns the final reports once they are paid for. The Consultant keeps its own methods and tools and may reuse general know-how." }),
      c({ heading: "LIABILITY", text: "Each party's total liability is limited to twice the fees paid or payable. The limit does not apply to death or personal injury caused by negligence, to fraud, or to any other liability that cannot be limited by law." }),
      c({ heading: "INDEMNITY", text: "Each party will cover the other against third party claims that its own materials infringe intellectual property rights." }),
      c({ heading: "INSURANCE", text: "Each party will keep reasonable insurance for its business. The Consultant will hold professional indemnity insurance of at least USD 1,000,000.", facts: ["1,000,000"] }),
      c({ heading: "CONFIDENTIALITY", text: "Each party will keep the other's confidential information private during the agreement and for 3 years afterwards.", facts: ["3 years"] }),
      c({ heading: "GOVERNING LAW", text: "This agreement is governed by the laws of the fictional Republic of Examplia. The parties will first try mediation, and each side pays its own costs. If mediation fails, the courts of Examplia can hear the dispute." }),
    ],
    qa: [
      { question: "What is the limit on each party's liability?", answerable: true, anchor: "limited to twice the fees paid or payable", mustMention: ["twice"] },
      { question: "Does the Consultant provide staff training?", answerable: false },
    ],
  },
  {
    id: "membership-unnumbered",
    title: "GYM MEMBERSHIP AGREEMENT",
    kind: "membership",
    layout: "unnumbered",
    parties: ["Pulse Fitness Ltd", "Jordan Sample"],
    entries: [
      c({ heading: "FEES", text: "The Member pays a joining fee of USD 99 and a monthly fee of USD 39, collected on the 1st of each month by direct debit.", facts: ["99", "39"] }),
      c({ heading: "MINIMUM PERIOD", text: "The membership has a minimum period of 24 months from 1 August 2026. After that it continues month to month until cancelled.", facts: ["24 months", "1 August 2026"] }),
      c({ heading: "CANCELLING", text: "The Member can cancel only by registered post to the Operator's head office, received by the 25th of the month before cancellation takes effect, and cancellation in person or by email is not accepted.", risk: r("auto_renewal", "medium", "only by registered post to the Operator's head office") }),
      c({ heading: "FEE CHANGES", text: "The Operator may increase the monthly fee at any time without notice.", risk: r("payment_terms", "medium", "increase the monthly fee at any time without notice") }),
      c({ heading: "LEAVING EARLY", text: "A Member who cancels during the minimum period must pay all remaining monthly fees plus an administration charge of USD 150.", risk: r("penalty", "high", "administration charge of USD 150"), facts: ["150"] }),
      c({ heading: "CLOSURES", text: "The Operator may close any facility for up to 60 days without refund or reduction in fees.", risk: r("one_sided_terms", "medium", "without refund or reduction in fees") }),
      c({ heading: "INJURY", text: "The Operator is not liable for injury or loss of any kind, including injury caused by its own negligence.", risk: r("liability", "high", "including injury caused by its own negligence") }),
      c({ heading: "MARKETING", text: "The Operator may share the Member's contact details with partner businesses for marketing.", arguable: "partner businesses for marketing" }),
      c({ heading: "DISPUTES", text: "Any dispute goes to binding arbitration, and the Member gives up the right to join a group claim. This agreement is governed by the laws of the fictional Republic of Examplia.", risk: r("dispute_resolution", "medium", "gives up the right to join a group claim") }),
    ],
    qa: [
      { question: "What is the monthly fee?", answerable: true, anchor: "a monthly fee of USD 39", mustMention: ["39"] },
      { question: "Is a towel service included?", answerable: false },
    ],
  },
  {
    id: "subcontract-heavy",
    title: "CONSTRUCTION SUBCONTRACT",
    kind: "subcontract",
    layout: "section",
    parties: ["Granite Build Ltd", "Pat Example Ltd"],
    entries: [
      c({ heading: "WORK", text: "The Subcontractor will fit out the ground floor of the Contractor's project at 20 Quay Street, Examplia City, for a fixed price of USD 86,000.", facts: ["86,000", "20 Quay Street"] }),
      c({ heading: "PAYMENT", text: "The Subcontractor will be paid only after the Contractor has itself been paid by the Client, however long that takes.", risk: r("payment_terms", "high", "only after the Contractor has itself been paid by the Client") }),
      c({ heading: "RETENTION", text: "The Contractor will hold back a retention of 10% of each payment until 24 months after completion.", risk: r("payment_terms", "medium", "retention of 10% of each payment"), facts: ["10%", "24 months"] }),
      c({ heading: "DELAY", text: "If the work finishes late the Subcontractor will pay USD 2,000 for each day of delay, with no upper limit, even where the delay is caused by the Contractor or the Client.", risk: r("penalty", "high", "even where the delay is caused by the Contractor or the Client"), facts: ["2,000"] }),
      c({ heading: "CHANGES", text: "The Contractor may instruct changes to the work at any time. The price for each change will be decided by the Contractor alone.", risk: r("one_sided_terms", "medium", "decided by the Contractor alone") }),
      c({ heading: "INDEMNITY", text: "The Subcontractor will cover the Contractor against all claims by workers and by the Client connected with the work, even where the Contractor is partly at fault.", risk: r("indemnity", "high", "even where the Contractor is partly at fault") }),
      c({ heading: "INSURANCE", text: "The Subcontractor will hold public liability insurance of USD 5,000,000 with an insurer approved by the Contractor.", arguable: "public liability insurance", facts: ["5,000,000"] }),
      c({ heading: "ENDING", text: "The Contractor may end this subcontract for any reason on 48 hours notice and will pay only for work it has accepted. The Subcontractor may not stop work for any reason, including non-payment.", risk: r("unilateral_termination", "high", "for any reason on 48 hours notice"), facts: ["48 hours"] }),
      c({ heading: "GOVERNING LAW", text: "This subcontract is governed by the laws of the fictional Republic of Examplia. Disputes will first go to an independent adjudicator, and each side pays its own costs." }),
    ],
    qa: [
      { question: "What is the fixed price for the work?", answerable: true, anchor: "fixed price of USD 86,000", mustMention: ["86,000"] },
      { question: "Is the Subcontractor entitled to a completion bonus?", answerable: false },
    ],
  },
  {
    id: "influencer-licence",
    title: "CONTENT CREATOR AGREEMENT",
    kind: "influencer",
    layout: "numbered",
    parties: ["Solenne Cosmetics Ltd", "Robin Example"],
    entries: [
      c({ heading: "CAMPAIGN", text: "The Creator will publish 4 videos about the Brand's skincare range during the term, following the brief in Schedule A." }),
      c({ heading: "FEE", text: "The Brand will pay USD 3,000 for each campaign.", facts: ["3,000"] }),
      c({ heading: "APPROVAL AND PAYMENT", text: "The Brand will pay within 60 days of approving the content, and the Brand may withhold approval without giving a reason.", risk: r("payment_terms", "medium", "withhold approval without giving a reason"), facts: ["60 days"] }),
      c({ heading: "CONTENT RIGHTS", text: "The Creator keeps ownership of the content, but gives the Brand a perpetual, worldwide, irrevocable licence to use it and the Creator's name and likeness in all media, with no further payment. The Creator may not use the content for any other purpose.", risk: r("ip_assignment", "high", "perpetual, worldwide, irrevocable licence") }),
      c({ heading: "EXCLUSIVITY", text: "For the term and for 12 months after the end of the agreement, the Creator will not work with any other beauty or lifestyle brand.", risk: r("non_compete", "high", "12 months after the end of the agreement"), facts: ["12 months"] }),
      c({ heading: "TERM", text: "The agreement lasts 6 months from 1 March 2026. It then renews for further 6 month periods on the same terms unless the Creator gives 60 days notice. The Brand may end it at any time.", risk: r("auto_renewal", "medium", "unless the Creator gives 60 days notice"), facts: ["6 months", "1 March 2026"] }),
      c({ heading: "CONDUCT", text: "The Brand may end this agreement and claim back all fees already paid if, in its sole opinion, the Creator's conduct has harmed the Brand's reputation.", risk: r("unilateral_termination", "medium", "in its sole opinion") }),
      c({ heading: "LIABILITY", text: "The Creator is liable for all losses of the Brand arising from the content, with no limit. The Brand's liability to the Creator is limited to the fees due.", risk: r("liability", "high", "The Creator is liable for all losses of the Brand") }),
      c({ heading: "ADVERTISING RULES", text: "Each party will follow the advertising disclosure rules and the Creator will label every video as an advertisement." }),
      c({ heading: "GOVERNING LAW", text: "This agreement is governed by the laws of the fictional Republic of Examplia, and its courts can hear any dispute." }),
    ],
    qa: [
      { question: "How many videos must the Creator publish?", answerable: true, anchor: "publish 4 videos", mustMention: ["4"] },
      { question: "Does the Brand provide free products?", answerable: false },
    ],
  },
];
