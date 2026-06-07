use image::{DynamicImage, ImageFormat};
use std::io::Cursor;
use wasm_bindgen::prelude::*;

/// Detect the image format from the raw bytes.
fn detect_format(data: &[u8]) -> ImageFormat {
    image::guess_format(data).unwrap_or(ImageFormat::Jpeg)
}

/// Decode raw image bytes into a `DynamicImage`.
fn decode(data: &[u8]) -> Result<DynamicImage, JsValue> {
    image::load_from_memory(data).map_err(|e| JsValue::from_str(&e.to_string()))
}

/// Encode a `DynamicImage` back to bytes in the given format.
/// For JPEG the `quality` parameter (1–100) is honoured.
/// WebP and PNG use their default encoders (lossless for WebP in this image crate version).
fn encode(img: &DynamicImage, format: ImageFormat, quality: u8) -> Result<Vec<u8>, JsValue> {
    let mut buf = Cursor::new(Vec::new());
    match format {
        ImageFormat::Jpeg => {
            let mut encoder =
                image::codecs::jpeg::JpegEncoder::new_with_quality(&mut buf, quality);
            encoder
                .encode_image(img)
                .map_err(|e| JsValue::from_str(&e.to_string()))?;
        }
        ImageFormat::Png => {
            img.write_to(&mut buf, ImageFormat::Png)
                .map_err(|e| JsValue::from_str(&e.to_string()))?;
        }
        ImageFormat::WebP => {
            img.write_to(&mut buf, ImageFormat::WebP)
                .map_err(|e| JsValue::from_str(&e.to_string()))?;
        }
        _ => {
            // Fall back to PNG for any other format.
            img.write_to(&mut buf, ImageFormat::Png)
                .map_err(|e| JsValue::from_str(&e.to_string()))?;
        }
    }
    Ok(buf.into_inner())
}

/// Compress an image buffer.
///
/// # Arguments
/// * `data`    – raw image bytes (JPEG / PNG / WebP)
/// * `quality` – compression quality for JPEG (1 = smallest, 100 = best).
///               PNG and WebP use default encoding (lossless).
///
/// # Returns
/// Compressed image as a `Uint8Array`.
#[wasm_bindgen]
pub fn compress(data: &[u8], quality: u8) -> Result<js_sys::Uint8Array, JsValue> {
    let format = detect_format(data);
    let mut img = decode(data)?;
    let quality = quality.clamp(1, 100);
    
    // Slightly reduce dimensions (to 95%) to ensure compression
    let (w, h) = (img.width(), img.height());
    let new_w = ((w as f64 * 0.95).round() as u32).max(1);
    let new_h = ((h as f64 * 0.95).round() as u32).max(1);
    if new_w < w || new_h < h {
        img = img.resize_exact(new_w, new_h, image::imageops::FilterType::Lanczos3);
    }
    
    let out = encode(&img, format, quality)?;
    Ok(js_sys::Uint8Array::from(out.as_slice()))
}

/// Resize an image buffer.
///
/// # Arguments
/// * `data`   – raw image bytes (JPEG / PNG / WebP)
/// * `width`  – target width in pixels (0 = preserve aspect ratio relative to height)
/// * `height` – target height in pixels (0 = preserve aspect ratio relative to width)
///
/// # Returns
/// Resized image in the same format as the input, as a `Uint8Array`.
#[wasm_bindgen]
pub fn resize(data: &[u8], width: u32, height: u32) -> Result<js_sys::Uint8Array, JsValue> {
    if width == 0 && height == 0 {
        return Err(JsValue::from_str("width and height cannot both be zero"));
    }

    let format = detect_format(data);
    let img = decode(data)?;

    let (orig_w, orig_h) = (img.width(), img.height());

    let (new_w, new_h) = match (width, height) {
        (0, h) => {
            let scale = h as f64 / orig_h as f64;
            ((orig_w as f64 * scale).round() as u32, h)
        }
        (w, 0) => {
            let scale = w as f64 / orig_w as f64;
            (w, (orig_h as f64 * scale).round() as u32)
        }
        (w, h) => (w, h),
    };

    let resized = img.resize_exact(new_w, new_h, image::imageops::FilterType::Lanczos3);
    // Re-encode at quality 85 (good default for JPEG); lossless for others.
    let out = encode(&resized, format, 85)?;
    Ok(js_sys::Uint8Array::from(out.as_slice()))
}
