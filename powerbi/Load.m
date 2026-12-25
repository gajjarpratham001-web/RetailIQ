// Blank query named LoadRetail. Define the ExportFolder text parameter first.
(tableName as text) as table =>
let
    Source = Parquet.Document(File.Contents(ExportFolder & "\" & tableName & ".parquet"))
in
    Source
