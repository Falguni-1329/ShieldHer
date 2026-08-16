from flask import Flask
from flask_cors import CORS
from routes.risk_score import risk_bp
from routes.detection import detection_bp

app = Flask(__name__)
CORS(app)
app.register_blueprint(risk_bp, url_prefix="/api")
app.register_blueprint(detection_bp, url_prefix="/api")

@app.get("/health")
def health():
    return {"status": "ok"}

if __name__ == "__main__":
    app.run(port=5000, debug=True)
