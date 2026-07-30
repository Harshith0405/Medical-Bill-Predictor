# MedCost Assistant — Medical Billing Cost Prediction

A Flask web app that predicts a patient's estimated hospital bill from
just **age**, **medical condition**, and **admission type** — then
recommends hospitals in three price tiers (premium / standard / budget)
for that condition.

The system auto-fills the fields a user shouldn't have to know
(expected length of stay, likely medication) from historical averages,
so the person only enters what they actually know about themselves.

---

## How it works

1. **Data** — `healthcare_dataset (1).csv` (55,500 patient records: age,
   condition, admission type, hospital, doctor, billing amount, length
   of stay, etc.)
2. **Feature engineering** — Length of stay is derived from admission/
   discharge dates. Each disease gets a lookup for its average stay and
   most common medication, computed once at training time.
3. **Model** — A regression model is trained on
   `[Age, Length of Stay, Disease (encoded), Admission Type (encoded)]`
   → `Billing Amount`. `model_creation.ipynb` trains a Linear Regression
   model (the version shipped in `medical_model.pkl`);
   `medical_billing_prediction_updated.ipynb` is the exploratory
   notebook that compares Linear Regression, Random Forest, and
   Gradient Boosting side by side (see `model_comparison.png`).
4. **Hospital tiers** — For each disease, hospitals are ranked by
   average billing amount and split into top 5 (premium), middle 5
   (standard), and bottom 5 (budget), each with their doctors, stay
   range, and average bill.
5. **Serving** — Everything the app needs (model, encoders, lookup
   tables, hospital tiers) is bundled into a single `medical_model.pkl`
   so `app.py` only has to load one file.

## Project structure

```
medical_cost_prediction/
├── app.py                                  # Flask app (routes: /, /predict, /hospitals)
├── medical_model.pkl                       # Trained model + encoders + lookup tables
├── model_creation.ipynb                    # Clean, final training pipeline (produces the .pkl)
├── medical_billing_prediction_updated.ipynb# Exploratory notebook: EDA + 3-model comparison
├── model_comparison.png                    # MAE / RMSE / R² bar chart across models
├── healthcare_dataset (1).csv              # Source dataset
├── requirements.txt
├── templates/
│   └── index.html                          # Single-page UI
└── static/
    ├── style.css
    ├── script.js
    └── bg1.png
```

## Setup

```bash
# 1. Create and activate a virtual environment (recommended)
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Run the app
python app.py
```

Then open **http://127.0.0.1:5000** in your browser.

> The model is already trained and saved in `medical_model.pkl`, so you
> don't need to run the notebooks to use the app. Only re-run
> `model_creation.ipynb` if you want to retrain on updated data.

## API

### `POST /predict`
```json
{ "age": 45, "disease": "Diabetes", "admission": "Emergency" }
```
Returns predicted billing amount plus a ±20% range, auto-filled stay
length and medication:
```json
{
  "predicted": 25587.95,
  "min_estimate": 20470.36,
  "max_estimate": 30705.54,
  "stay_days": 15.4,
  "medication": "Lipitor",
  "disease": "Diabetes",
  "admission": "Emergency",
  "age": 45
}
```

### `POST /hospitals`
```json
{ "disease": "Diabetes", "tier": "top" }
```
Returns the 5 hospitals in that tier for that disease, with doctors,
stay range, and average bill.

Both endpoints validate their inputs and return `400` with an
`"error"` message on bad input (unknown disease/admission type, age
out of range, etc.).

## Tech stack

- **Backend:** Flask
- **ML:** scikit-learn (Linear Regression / Random Forest / Gradient
  Boosting), pandas, numpy
- **Frontend:** vanilla HTML/CSS/JS (no framework)

## Notes / possible next steps

- Retrain periodically as new billing data comes in — the lookup
  tables and hospital tiers are only as good as the dataset they're
  built from.
- The `±20%` prediction range is a simple heuristic; a model that
  outputs a real confidence interval (e.g. quantile regression) would
  be more principled.
- For production deployment, run behind a WSGI server (e.g. gunicorn)
  rather than Flask's built-in dev server, and set `FLASK_DEBUG=0`.
