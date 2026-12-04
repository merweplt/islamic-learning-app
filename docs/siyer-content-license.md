# AYETİZ siyer okumaları — kaynak ve lisans kaydı

## Yayınlanan içerik

`src/constants/siyer-readings.ts` aracılığıyla sunulan 16 bölüm, 90 alt başlık ve yaklaşık 16934 kelimelik siyer anlatımı, belirtilen Vikipedi maddelerinden seçilerek, sadeleştirilerek ve yeniden düzenlenerek hazırlanmış bir AYETİZ uyarlamasıdır. Asıl anlatı `src/constants/siyer-narratives.ts`, bölüm bilgileri `src/constants/siyer-chapter-metadata.json` dosyasındadır. Açıklayıcı bağlantılar ve düşünme soruları eklenmiştir; bir kaynak kitabın eksiksiz aktarımı veya doğrudan hadis/hutbe metni değildir. Bu uyarlanmış siyer metinleri **Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)** ile sunulur.

22 Ekim 2026 tam genişletme: İlk iki bölümde denenen kronolojik anlatım 16 bölümün tamamına uygulandı. Her bölümün metni, kullanıcının bu isteği öncesindeki uzunluğunun en az iki katıdır. Karşılaştırma değerleri `docs/siyer-length-baseline-v2.json`, sonuçlar `docs/siyer-expansion-review.md` dosyasında bulunur. Uydurma konuşma veya iç dünyaya ilişkin sahne eklenmedi. Siyer düşünme soruları kullanıcı isteğiyle açılır; kaynak atıfları ve mevcut kayıt kimlikleri korunur.

Atıf: İlgili Türkçe Vikipedi maddelerine katkıda bulunanlar; uyarlama ve düzenleme: AYETİZ. Her bölümün kullandığı maddeler bölüm bilgilerindeki `sources` alanında, kalıcı sürüm ve katkı geçmişi bağlantıları ise `docs/siyer-source-manifest.json` dosyasında kayıtlıdır. Aynı bilgiler uygulamada bölümün “Kaynak ve kullanım izni” alanında gösterilir. Kaynak metinlere eşlik eden görseller kullanılmadı. Genişletmeden önce manifestteki ilk 13 sabit revizyonun içeriklerine Vikipedi API üzerinden erişildi; kaynaklar sessizce güncel sürümlerle değiştirilmedi.

Eski sekiz bölümün kimlikleri (`cocukluk`, `guven`, `vahiy`, `davet`, `hicret`, `medine`, `hudeybiye`, `veda`) korundu. Önceki favoriler, tamamlanma kayıtları ve son bölüm bağlantıları geçerlidir. Yeni metinler önceki kısa TDV özetlerinin yerini alır; kıssa bölümünün kaynak düzeni ayrı tutulur.

## Yeniden kullanım koşulları

Uzun okuma düzenlemesi: İlk iki bölüme Mekke’nin toplumsal çevresi, süt aile, Yesrib yolculuğu, Ebû Tâlib’in ailesi ve Hilfü’l-fudûl hakkında ayrıntılar eklendi. Hilfü’l-fudûl olayının çerçevesi ayrıca https://islamansiklopedisi.org.tr/hilful-fudul maddesiyle karşılaştırıldı. Bu bağlantı açık lisanslı metin kaynağı olarak gösterilmez; TDV metni aynen aktarılmadı.

CC BY-SA 4.0, ticari kullanım dahil paylaşma ve uyarlamaya izin verir. Kaynağı/katkıda bulunanları uygun biçimde belirtmek, lisansa bağlantı vermek, değişiklikleri açıklamak ve uyarlanmış metni aynı lisansla sunmak gerekir. Lisansın tanıdığı kullanım haklarına ek sınırlama getirilemez. Bu kayıt siyer metinlerini kapsar; uygulamadaki diğer içerik ve varlıkların lisansları ayrıca geçerlidir. Açık lisans, her türlü kullanım için genel bir hukuki garanti değildir.

- Lisans özeti: https://creativecommons.org/licenses/by-sa/4.0/deed.tr
- Tam lisans: `docs/licenses/SIYER-CC-BY-SA-4.0.txt`
- Wikimedia yeniden kullanım/atıf koşulları: https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use/tr
- Kaynak doğrulama tarihi: 22 Ekim 2026. Sabit revizyonlar manifest dosyasında bulunur.

Vikipedi'nin açık lisansı, kaynaklarda aktarılan tarihî iddiaların tek tek kesinliğini garanti etmez. Anlatımda tartışmalı doğum tarihi, kişi sayıları ve konuşma metinleri kesinleştirilmedi; rivayet farklılıkları ilgili yerlerde belirtildi. Güncel değerlendirmeler doğrudan tarihî alıntı gibi sunulmadı.

## Teknik doğrulama

`node --test scripts/test-siyer.cjs scripts/test-mvp.cjs scripts/test-quran.cjs`: bölüm kimlikleri, lisans/atıf kapsamı, kaynak revizyon bağlantıları ve mevcut kayıtlar kontrol edilir. `node scripts/review-mvp-browser.cjs --siyer-only`: bölüm listesi, filtreler, uzun okuma, alt başlıklar, kaynak/lisans görünümü, favori, not, tamamlanma, önceki/sonraki ve kayıtlı bölümden devam akışını kontrol eder. Lint, TypeScript ve web export ayrıca çalıştırılır.
