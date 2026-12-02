UPDATE "Lead"
SET "stage" = CASE "stage"
  WHEN 'Site visit' THEN 'Site Visit'
  WHEN 'Booked' THEN 'Won'
  ELSE "stage"
END;

UPDATE "Activity"
SET "fromStage" = CASE "fromStage"
      WHEN 'Site visit' THEN 'Site Visit'
      WHEN 'Booked' THEN 'Won'
      ELSE "fromStage"
    END,
    "toStage" = CASE "toStage"
      WHEN 'Site visit' THEN 'Site Visit'
      WHEN 'Booked' THEN 'Won'
      ELSE "toStage"
    END;
