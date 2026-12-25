// Invented deal stories on top of the official synthetic properties.
// Every day is relative to the day the seed runs, so the mix stays realistic:
//   history: [daysAgo, STAGE | "NOTE" | "DONE", note]   (first entry is the lead arriving)
//   next:    [action, dueInDays]    closeIn: days until closing
//   value:   offer/contract price; before an offer exists the asking price is used
// All seller names are fictional.

export const SEED_PLAN = [
  // ---- Daniel -------------------------------------------------------------
  { ref: "P001", owner: "daniel", seller: "Rosa Whitfield", next: ["Call seller to confirm the walkthrough time", 0], history: [
    [1, "LEAD", "Inherited the house and lives out of state. Wants a simple sale."] ] },
  { ref: "P002", owner: "daniel", seller: "Tomas Greer", next: ["Return seller's voicemail about the roof", -2], history: [
    [6, "LEAD", "Left a voicemail asking for a quick cash offer. Mentioned a roof leak."] ] },
  { ref: "P003", owner: "daniel", seller: "Lena Oduya", next: ["Review contractor's repair bid", 2], history: [
    [9, "LEAD", "Townhouse, tenant moves out at the end of the month."],
    [7, "EVALUATION", "Seller agreed to a walkthrough."],
    [2, "NOTE", "Walkthrough done. Kitchen and both HVAC units need replacing."] ] },
  { ref: "P004", owner: "daniel", seller: "Walt Brandner", history: [
    [14, "LEAD", "Referred by a past seller."],
    [12, "EVALUATION", "Photos received, comparable sales pulled."],
    [8, "NOTE", "Seller travelling this week, asked me to try again when back."] ] },
  { ref: "P005", owner: "daniel", seller: "Priscilla Yoon", next: ["Send repair estimate to underwriting", 0], history: [
    [5, "LEAD", "Seller is relocating for work, flexible on closing."],
    [3, "EVALUATION", "Walkthrough booked."],
    [1, "NOTE", "Foundation looks fine. Plumbing is original and needs a budget."] ] },
  { ref: "P006", owner: "daniel", seller: "Andre Falk", value: 136000, next: ["Call seller for an answer on the offer", 1], history: [
    [10, "LEAD", "Listed with us after a failed retail sale."],
    [8, "EVALUATION", "Seller sent the old inspection report."],
    [1, "OFFER_SENT", "Offered $136,000, as-is, 21-day close."] ] },
  { ref: "P007", owner: "daniel", seller: "Gwen Castillo", value: 268000, next: ["Chase seller for a response to the offer", -1], history: [
    [12, "LEAD", "Wants to sell before school starts."],
    [9, "EVALUATION", "Single bath limits resale value."],
    [4, "OFFER_SENT", "Offered $268,000. Seller wants to talk to family first."] ] },
  { ref: "P008", owner: "daniel", seller: "Hollis Barnes", value: 221000, next: ["Check in once seller's attorney has reviewed", 3], history: [
    [15, "LEAD", "On the market a long time, seller is tired of showings."],
    [13, "EVALUATION", "Comparable sales support our number."],
    [5, "OFFER_SENT", "Offered $221,000. Seller's attorney is reviewing."] ] },
  { ref: "P009", owner: "daniel", seller: "Marguerite Shaw", value: 312000, closeIn: 1, next: ["Attend closing at the title office", 1], history: [
    [30, "LEAD", "Seller called after a neighbor sold to us."],
    [28, "EVALUATION", "Clean title, light cosmetic work."],
    [24, "OFFER_SENT", "Offered $305,000."],
    [16, "NEGOTIATION", "Seller countered at $318,000."],
    [10, "UNDER_CONTRACT", "Signed at $312,000."],
    [1, "NOTE", "Title company confirmed the final figures and closing time."] ] },
  { ref: "P010", owner: "daniel", seller: "Desmond Pryor", value: 238000, next: ["Send revised price after the inspection", -3], history: [
    [18, "LEAD", "Seller needs funds for a move."],
    [16, "EVALUATION", "Thin margin on resale. Repairs drive the price."],
    [12, "OFFER_SENT", "Offered $238,000."],
    [10, "UNDER_CONTRACT", "Seller signed the same week."],
    [6, "NEGOTIATION", "Inspection found cast-iron drain damage. Price reopened."],
    [5, "NOTE", "Seller open to a lower price but wants the plumber's report."] ] },
  { ref: "P011", owner: "daniel", seller: "Bettina Croft", value: 178000, next: ["Answer seller's counter on closing costs", 1], history: [
    [11, "LEAD", "Second house, seller no longer wants to be a landlord."],
    [9, "EVALUATION", "Tenant is month to month."],
    [5, "OFFER_SENT", "Offered $174,000."],
    [2, "NEGOTIATION", "Countered at $182,000 with us paying closing costs."],
    [1, "NOTE", "We are at $178,000. Only closing costs are left to settle."] ] },
  { ref: "P012", owner: "daniel", seller: "Ivan Lockhart", value: 243000, closeIn: 6, next: ["Confirm title work is complete", 4], history: [
    [25, "LEAD", "Seller found us online."],
    [23, "EVALUATION", "Walkthrough went well."],
    [18, "OFFER_SENT", "Offered $243,000."],
    [9, "UNDER_CONTRACT", "Accepted without a counter."],
    [5, "NOTE", "Title search ordered."] ] },
  { ref: "P013", owner: "daniel", seller: "Noreen Tully", history: [
    [2, "LEAD", "Web form lead. No phone conversation yet."] ] },
  { ref: "P014", owner: "daniel", seller: "Curtis Vann", history: [
    [20, "LEAD", "Duplex, one side vacant."],
    [18, "EVALUATION", "Repairs quoted at $36,000."],
    [15, "LOST", "Numbers do not work: repairs erase nearly all of the resale margin."] ] },
  { ref: "P015", owner: "daniel", seller: "Simone Adler", next: ["First call with the seller", 1], history: [
    [0, "LEAD", "County records show a recent inheritance. Letter answered today."] ] },
  { ref: "P016", owner: "daniel", seller: "Royce Pennington", value: 122000, history: [
    [28, "LEAD", "Seller behind on repairs."],
    [25, "EVALUATION", "Large house, one bath."],
    [20, "OFFER_SENT", "Offered $118,000."],
    [17, "NEGOTIATION", "Seller asked for $135,000. We went to $122,000."],
    [12, "LOST", "Seller accepted a higher offer from another buyer."] ] },
  { ref: "P017", owner: "daniel", seller: "Odette Marsh", value: 159000, closeIn: 12, next: ["Collect signed tenant paperwork", -1], history: [
    [21, "LEAD", "Duplex with two paying tenants."],
    [19, "EVALUATION", "Leases reviewed."],
    [15, "OFFER_SENT", "Offered $155,000."],
    [12, "NEGOTIATION", "Seller wanted $163,000."],
    [7, "UNDER_CONTRACT", "Signed at $159,000."],
    [2, "NOTE", "One tenant still has to sign the lease transfer."] ] },
  { ref: "P018", owner: "daniel", seller: "Felix Arroyo", value: 151000, closeIn: -3, history: [
    [45, "LEAD", "Seller already moved out."],
    [43, "EVALUATION", "Vacant and clean."],
    [39, "OFFER_SENT", "Offered $148,000."],
    [35, "NEGOTIATION", "Seller asked for $155,000."],
    [30, "UNDER_CONTRACT", "Signed at $151,000."],
    [3, "CLOSED", "Closed on schedule."] ] },
  { ref: "P019", owner: "daniel", seller: "Constance Bell", value: 402000, closeIn: -8, history: [
    [52, "LEAD", "Estate sale handled by the family."],
    [49, "EVALUATION", "Large repair budget needed."],
    [44, "OFFER_SENT", "Offered $402,000."],
    [38, "UNDER_CONTRACT", "Family accepted."],
    [8, "CLOSED", "Closed. Family thanked us for the patience."] ] },
  { ref: "P020", owner: "daniel", seller: "Emmett Sloan", value: 99000, next: ["Call seller about the offer", 0], history: [
    [7, "LEAD", "Seller wants to downsize."],
    [5, "EVALUATION", "Small house, simple repairs."],
    [2, "OFFER_SENT", "Offered $99,000."] ] },

  // ---- Marcus -------------------------------------------------------------
  { ref: "P021", owner: "marcus", seller: "Yvette Nolan", next: ["Get a second bid for the kitchen", 2], history: [
    [6, "LEAD", "Seller moving in with family."],
    [4, "EVALUATION", "Strong resale estimate for the street."],
    [1, "NOTE", "First kitchen bid came in high."] ] },
  { ref: "P022", owner: "marcus", seller: "Amos Kettering", value: 89000, closeIn: 0, next: ["Attend closing, signing at 2 PM", 0], history: [
    [33, "LEAD", "Seller wants to close before year end."],
    [31, "EVALUATION", "Light repairs only."],
    [27, "OFFER_SENT", "Offered $89,000."],
    [20, "UNDER_CONTRACT", "Accepted."],
    [2, "NOTE", "All documents are with the title company."] ] },
  { ref: "P023", owner: "marcus", seller: "Janelle Ortiz", history: [
    [8, "LEAD", "Asked for a call back after work hours."] ] },
  { ref: "P024", owner: "marcus", seller: "Boyd Haskins", value: 88000, next: ["Follow up on the unanswered offer", -2], history: [
    [9, "LEAD", "Seller has had two buyers fall through."],
    [8, "EVALUATION", "Confirmed the repair list from photos."],
    [3, "OFFER_SENT", "Offered $88,000, no financing contingency."] ] },
  { ref: "P025", owner: "marcus", seller: "Delphine Roe", value: 206000, next: ["Meet seller to discuss the gap", 1], history: [
    [22, "LEAD", "Townhouse, seller retiring."],
    [20, "EVALUATION", "Association rules checked."],
    [15, "OFFER_SENT", "Offered $201,000."],
    [9, "NEGOTIATION", "Seller holding at $214,000."],
    [8, "NOTE", "Moved to $206,000. No answer since."] ] },
  { ref: "P026", owner: "marcus", seller: "Terrence Obi", next: ["Book the walkthrough", 1], history: [
    [1, "LEAD", "Good first call. Seller is flexible."] ] },
  { ref: "P027", owner: "marcus", seller: "Harriet Quill", next: ["Send comparable sales to the seller", -1], history: [
    [13, "LEAD", "Seller unsure whether to sell or rent."],
    [11, "EVALUATION", "Walkthrough done."],
    [4, "NOTE", "Seller wants to see comparable sales before talking price."] ] },
  { ref: "P028", owner: "marcus", seller: "Milton Drews", value: 101000, closeIn: -5, history: [
    [50, "LEAD", "Seller had paid off the house."],
    [47, "EVALUATION", "Good condition."],
    [41, "OFFER_SENT", "Offered $101,000."],
    [33, "UNDER_CONTRACT", "Accepted."],
    [5, "CLOSED", "Closed."] ] },
  { ref: "P029", owner: "marcus", seller: "Paulette Finch", value: 170000, history: [
    [26, "LEAD", "Seller comparing several buyers."],
    [24, "EVALUATION", "Major repairs needed."],
    [21, "OFFER_SENT", "Offered $170,000."],
    [10, "LOST", "Seller decided to keep the house and rent it out."] ] },
  { ref: "P030", owner: "marcus", seller: "Gordon Achebe", value: 301000, next: ["Send final terms", 2], history: [
    [14, "LEAD", "Seller buying another house at the same time."],
    [12, "EVALUATION", "Walkthrough done with contractor."],
    [8, "OFFER_SENT", "Offered $295,000."],
    [3, "NEGOTIATION", "Seller asked for $308,000 and a later closing."],
    [1, "NOTE", "Settling around $301,000."] ] },
];
