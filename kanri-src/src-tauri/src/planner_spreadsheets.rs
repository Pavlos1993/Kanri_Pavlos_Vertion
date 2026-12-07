use calamine::{open_workbook_auto, Data, Reader, SheetType, SheetVisible};
use std::path::Path;

pub fn workbook_text(path: &Path, budget: usize) -> Result<String, String> {
    let mut workbook = open_workbook_auto(path)
        .map_err(|_| "Could not open this workbook. Check whether it is damaged or password-protected.")?;
    let mut text = String::new();
    let mut populated = false;
    let sheets = workbook.sheets_metadata().iter().filter(|sheet|
        sheet.typ == SheetType::WorkSheet && sheet.visible == SheetVisible::Visible)
        .map(|sheet| sheet.name.clone()).collect::<Vec<_>>();
    for name in sheets {
        let sheet = workbook.worksheet_range(&name).map_err(|_| format!("Could not read the sheet “{name}”."))?;
        if sheet.is_empty() { continue; }
        if sheet.height().saturating_mul(sheet.width()) > budget {
            return Err("This workbook is too large for the briefing. Attach a smaller range as CSV.".into());
        }
        let (row, column) = sheet.start().unwrap_or_default();
        text.push_str(&format!("Sheet: {name} (starts at Excel row {}, column {})\n", row + 1, column + 1));
        for row in sheet.rows() {
            let last = row.iter().rposition(|cell| !matches!(cell, Data::Empty));
            let Some(last) = last else {
                text.push('\n');
                if text.len() > budget { return Err("The workbook text exceeds the planner budget.".into()); }
                continue;
            };
            populated = true;
            for (index, cell) in row[..=last].iter().enumerate() {
                if index > 0 { text.push(','); }
                let value = match cell {
                    Data::DateTime(value) => value.as_datetime().map(|date| date.to_string()).unwrap_or_else(|| value.to_string()),
                    _ => cell.to_string(),
                };
                if value.contains([',', '"', '\r', '\n']) {
                    text.push('"');
                    text.push_str(&value.replace('"', "\"\""));
                    text.push('"');
                } else {
                    text.push_str(&value);
                }
                if text.len() > budget { return Err("The workbook text exceeds the planner budget. Attach a smaller range as CSV.".into()); }
            }
            text.push('\n');
        }
        text.push('\n');
    }
    if !populated { return Err("No populated spreadsheet cells were found.".into()); }
    if text.len() > budget { return Err("The workbook text exceeds the planner budget.".into()); }
    Ok(text)
}
