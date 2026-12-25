// Blank query named dim_customers
let
    Buyers = LoadRetail("dim_customers"),
    Scores = LoadRetail("profiles"),
    Joined = Table.NestedJoin(Buyers,{"customer_id"},Scores,{"customer_id"},"Snapshot",JoinKind.LeftOuter),
    Fields = {"segment","rfm","cluster","frequency","recency","monetary","risk","predicted_gbp","drivers"},
    Expanded = Table.ExpandTableColumn(Joined,"Snapshot",Fields,Fields)
in
    Expanded
