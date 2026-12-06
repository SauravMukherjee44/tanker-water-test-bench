FROM python:3.12-slim
WORKDIR /bench
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY pilot.py pilot.json pilot.sha256 report.py test_pilot.py ./
COPY images/ images/
COPY results/ results/
CMD ["sh", "-ec", "python -m unittest -v test_pilot && python pilot.py check && python report.py --verify"]
