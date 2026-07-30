from flask import Flask, render_template, request, jsonify
import pickle
import os
import numpy as np

app = Flask(__name__)

# Load model on startup
with open('medical_model.pkl', 'rb') as f:
    saved = pickle.load(f)

model          = saved['model']
le_disease     = saved['le_disease']
le_admission   = saved['le_admission']
stay_lookup    = saved['stay_lookup']
med_lookup     = saved['med_lookup']
diseases       = saved['diseases']
admission_types = saved['admission_types']
hospital_info  = saved['hospital_info']


@app.route('/')
def index():
    return render_template('index.html',
                           diseases=diseases,
                           admission_types=admission_types)


@app.route('/predict', methods=['POST'])
def predict():
    data = request.get_json(silent=True) or {}

    try:
        age       = int(data['age'])
        disease   = data['disease']
        admission = data['admission']
    except (KeyError, TypeError, ValueError):
        return jsonify({'error': 'age, disease and admission are required'}), 400

    if disease not in diseases:
        return jsonify({'error': f'Unknown disease "{disease}"'}), 400
    if admission not in admission_types:
        return jsonify({'error': f'Unknown admission type "{admission}"'}), 400
    if not (1 <= age <= 120):
        return jsonify({'error': 'age must be between 1 and 120'}), 400

    # Auto-fill
    stay         = stay_lookup[disease]
    medication   = med_lookup[disease]

    # Encode
    d_enc        = le_disease.transform([disease])[0]
    a_enc        = le_admission.transform([admission])[0]

    # Predict
    X_new        = np.array([[age, stay, d_enc, a_enc]])
    predicted    = saved['model'].predict(X_new)[0]

    return jsonify({
        'predicted'    : round(predicted, 2),
        'min_estimate' : round(predicted * 0.80, 2),
        'max_estimate' : round(predicted * 1.20, 2),
        'stay_days'    : stay,
        'medication'   : medication,
        'disease'      : disease,
        'admission'    : admission,
        'age'          : age,
    })


@app.route('/hospitals', methods=['POST'])
def hospitals():
    data    = request.get_json(silent=True) or {}
    disease = data.get('disease')
    tier    = data.get('tier')   # 'top', 'middle', 'bottom'

    if disease not in hospital_info:
        return jsonify({'error': f'Unknown disease "{disease}"'}), 400
    if tier not in ('top', 'middle', 'bottom'):
        return jsonify({'error': 'tier must be one of: top, middle, bottom'}), 400

    return jsonify({'hospitals': hospital_info[disease][tier]})


if __name__ == '__main__':
    debug_mode = os.environ.get('FLASK_DEBUG', '1') == '1'
    app.run(debug=debug_mode)
