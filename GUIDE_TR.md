# Weather AI Projesi Tanıtım ve Kullanım Kılavuzu

Bu kılavuz, **Weather AI** uygulamasının nasıl çalıştığını, hangi bileşenlerden oluştuğunu ve geliştirici/analist açısından nasıl kullanılacağını Türkçe olarak açıklar.

## 1. Genel Bakış
- **Amaç:** Açık meteoroloji verileri (Meteostat) ve makine öğrenmesi modelleri kullanarak belirli bir konum için 1–3 günlük saatlik hava tahminleri üretmek.
- **Teknoloji Yığını:**
  - Backend: Python 3.11, FastAPI, scikit-learn.
  - Veri İşleme: pandas, Meteostat SDK.
  - Modeller: RandomForestRegressor (sıcaklık), isteğe bağlı RandomForestClassifier (yağış olasılığı).
  - Frontend: React + Vite, TailwindCSS, Recharts.
- **Çalışma Şekli:** Backend servis `/forecast` uç noktası üzerinden tahmin üretir. Frontend arayüz kullanıcıya grafikler, meta bilgiler ve yeniden eğitim kontrolleri sunar.

## 2. Veri Süreci
1. **Veri Toplama:** `weather_ai.data.ingest` modülü Meteostat API’sinden hedef konum için saatlik verileri çeker. Dosyalar `data/cache/` klasöründe saklanır ve tekrar kullanım için önbelleğe alınır.
2. **Özellik Mühendisliği:** `weather_ai.data.features` modülü:
   - Saat, yıl içindeki gün gibi zaman sinüs/kosinüs dönüşümlerini,
   - Geriye dönük sıcaklık lag değerlerini,
   - Yağış etiketlerine dayalı sınıflandırma özelliklerini üretir.
3. **Model Eğitimi:** `weather_ai.models.random_forest_train`:
   - Sıcaklık tahmini için `RandomForestRegressor` modelini eğitir.
   - Yağış bilgisi mevcutsa aynı özellik setiyle `RandomForestClassifier` kullanarak yağış olasılık modelini oluşturur.
   - Modeller `models/` dizinine joblib formatında kaydedilir.

## 3. Backend API’si
- **`GET /health`**
  - Servis durumu, modelin en son ne zaman eğitildiği gibi meta verileri döndürür.
- **`GET /forecast`**
  - Parametreler: `lat`, `lon`, `hours` (1–72), opsiyonel `force`.
  - Dönen veri yapısı:
    ```json
    {
      "request": {"lat": 41.0082, "lon": 28.9784, "hours": 48},
      "model": {"name": "RandomForestRegressor", "trained_at": "..."},
      "features": ["temp_lag_1", "hour_sin", ...],
      "predictions": [
        {"t": "2025-10-25T12:00:00Z", "temp": 19.3, "rain_prob": null}
      ]
    }
    ```
- **`POST /train`**
  - Gövde: `{ "lat": 41.0082, "lon": 28.9784, "days": 730, "force": true }`.
  - Eğitimi başlatır, modeli günceller ve MAE/RMSE sonuçlarını döndürür.
  - Bu uç nokta frontend üzerindeki “Retrain Model” butonu ile tetiklenebilir.
- **CORS:** `http://localhost:5173` ve `http://127.0.0.1:5173` kaynaklarına izin verilmiştir.

## 4. Frontend Uygulaması
- **Konum Seçimi:** İstanbul, Gaziantep veya Ankara hazır listeden seçilebilir. “Custom” seçerek koordinatlar manuel girilebilir.
- **Tahmin Formu:** Saatlik ufuk (24/48/72) seçimi ve isteğe bağlı “Force fresh data pull” (önbelleği yenile) işareti.
- **Grafikler:**
  - Sıcaklık tahminleri için çizgi grafik.
  - Yağış olasılığı modeli hazırsa yüzde değerlerini gösteren sütun grafik.
- **Model Metadata Paneli:** Model adı, son eğitim zamanı, kullanılan özellikler ve isteğin özet bilgisi görüntülenir.
- **Eğitim Butonu:** Seçilen koordinasyon için backend modelini yeniden eğitir, sonuçlar ekranda mesaj olarak gösterilir.

## 5. Çalışma Mantığı
1. Kullanıcı arayüz üzerinden konum ve ufku seçer.
2. Frontend, FastAPI sunucusuna `/forecast` isteği gönderir.
3. Backend:
   - Gerekirse Meteostat önbelleğinden veri okur veya yenisini çeker.
   - Daha önce kaydedilmiş RandomForest modelini yükler.
   - Gerekli özellikleri üretir ve saatlik tahminleri iteratif şekilde hesaplar.
   - Yağış sınıflandırıcısı mevcutsa her adım için yağış olasılığı üretir.
4. Sonuçlar JSON olarak frontend’e iletilir; Recharts bileşenleri grafikleri çizer.
5. Kullanıcı “Retrain Model” komutu verdiğinde, backend yeni verilerle modeli günceller ve anlık olarak API belleğine yeniden yükler.

## 6. Eğitim Detayları
- **Sıcaklık Modeli:** `RandomForestRegressor`
  - 300 ağaç (`n_estimators=300`), `random_state=42`, tüm çekirdekleri (`n_jobs=-1`) kullanır.
  - Medyan bazlı `SimpleImputer` ile eksik değerler giderilir.
  - Eğitim/test ayrımı zaman sırasını koruyacak şekilde yapılır (`shuffle=False`).
  - Değerlendirme ölçütleri: MAE (ortalama mutlak hata) ve RMSE.
- **Yağış Modeli:** `RandomForestClassifier`
  - Aynı özellik seti. `prcp > 0` olan örnekler “yağmur var” olarak 1 etiketlenir.
  - Eğitim başarılıysa tahmin çıktısında `rain_prob` 0–1 aralığındaki olasılık olarak sunulur; aksi durumda `null`.

## 7. Dosya/Dizin Düzeni
```
weather prediction/
├── data/             # Olası ham veriler ve cache (gitignore)
├── models/           # Eğitilmiş joblib modelleri (gitignore)
├── weather_ai/       # Python paket yapısı
│   ├── data/         # Ingest & feature scriptleri
│   ├── models/       # Eğitim ve tahmin servisleri
│   └── api/          # FastAPI uygulaması
├── frontend/         # React arayüzü
├── RUN_INSTRUCTIONS.md
└── GUIDE_TR.md       # (bu belgede) Türkçe tanıtım
```

## 8. Önerilen Senaryo
1. `python -m weather_ai.data.ingest --lat 41.0082 --lon 28.9784` komutuyla veriyi indir.
2. `python -m weather_ai.models.random_forest_train --lat 41.0082 --lon 28.9784` ile modeli eğit.
3. `uvicorn weather_ai.api.app:app --reload` komutuyla backend’i başlat.
4. `cd frontend && npm install && npm run dev` ile arayüzü başlat.
5. Tarayıcıda http://localhost:5173 adresine gir; İstanbul, Gaziantep veya Ankara için tahmin al.
6. Gerekirse “Retrain Model” butonu ile yeni veriyle modeli güncelle.

## 9. Genişletme Fikirleri
- Meteostat dışı veri sağlayıcıları (OpenWeatherMap, NOAA) ile veri setini zenginleştirme.
- Prophet, ARIMA veya LSTM gibi farklı zaman serisi modelleri entegre ederek karşılaştırmalı analiz.
- Docker tabanlı dağıtım, otomatik test ve CI/CD boru hattı.
- Frontend’de çoklu model grafikleri veya kullanıcıya özel raporlama ekranları.

---
Bu döküman, projenin teknik çalışma şeklini özetleyerek hem geliştiriciye hem de paydaşlara hızlı bir şekilde proje vizyonunu aktarmayı amaçlar. Ayrıntılı adımlar ve komutlar için `RUN_INSTRUCTIONS.md` dosyasına başvurabilirsiniz.
