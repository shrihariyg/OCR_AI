package com.assistant.ocr.utils

import android.annotation.SuppressLint
import android.graphics.Bitmap
import android.graphics.Rect
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

class CameraAnalyzer(
    private val onTextDetected: (String, List<Rect>) -> Unit,
    private val onStabilityChanged: (Boolean) -> Unit
) : ImageAnalysis.Analyzer {

    private val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
    private var lastAnalyzedTimestamp = 0L
    private var lastHash: Long = 0L
    private var lastText: String = ""
    private var stableFrameCount = 0
    private val analysisScope = CoroutineScope(Dispatchers.Default)

    @SuppressLint("UnsafeOptInUsageError")
    override fun analyze(imageProxy: ImageProxy) {
        val currentTimestamp = System.currentTimeMillis()
        // Throttle frame analysis to 1 frame every 700ms to conserve battery and CPU
        if (currentTimestamp - lastAnalyzedTimestamp < 700L) {
            imageProxy.close()
            return
        }
        
        lastAnalyzedTimestamp = currentTimestamp
        val mediaImage = imageProxy.image
        
        if (mediaImage != null) {
            val rotationDegrees = imageProxy.imageInfo.rotationDegrees
            val inputImage = InputImage.fromMediaImage(mediaImage, rotationDegrees)

            // Convert frame to bitmap for stability hashing
            val bitmap = imageProxy.toBitmap()
            if (bitmap != null) {
                analysisScope.launch {
                    val currentHash = ImageHash.computeAverageHash(bitmap)
                    val distance = ImageHash.hammingDistance(currentHash, lastHash)
                    lastHash = currentHash

                    // A Hamming distance of <= 5 indicates the camera is highly stable (stationary)
                    val isPhysicallyStable = distance <= 5
                    
                    recognizer.process(inputImage)
                        .addOnSuccessListener { visionText ->
                            val textBlocks = visionText.textBlocks
                            val rectList = textBlocks.mapNotNull { it.boundingBox }
                            val fullText = visionText.text.trim()

                            if (fullText.isNotBlank()) {
                                // Double stability check: physical stability + text content consistency
                                val isTextMatches = fullText.length == lastText.length || 
                                        fullText.substring(0, minOf(10, fullText.length)) == 
                                        lastText.substring(0, minOf(10, lastText.length))
                                
                                if (isPhysicallyStable && isTextMatches) {
                                    stableFrameCount++
                                } else {
                                    stableFrameCount = 0
                                    onStabilityChanged(false)
                                }

                                lastText = fullText

                                // If frame has been stable for 2 cycles (approx 1.5 seconds), notify observer
                                if (stableFrameCount >= 2) {
                                    onStabilityChanged(true)
                                    onTextDetected(fullText, rectList)
                                }
                            } else {
                                stableFrameCount = 0
                                onStabilityChanged(false)
                            }
                        }
                        .addOnFailureListener {
                            stableFrameCount = 0
                            onStabilityChanged(false)
                        }
                        .addOnCompleteListener {
                            imageProxy.close()
                        }
                }
            } else {
                imageProxy.close()
            }
        } else {
            imageProxy.close()
        }
    }

    // Convert ImageProxy to Bitmap helper
    private fun ImageProxy.toBitmap(): Bitmap? {
        val plane = planes[0]
        val buffer = plane.buffer
        val pixelStride = plane.pixelStride
        val rowStride = plane.rowStride
        val rowPadding = rowStride - pixelStride * width
        
        // Simple conversion to bitmap from direct buffers
        return try {
            val bmp = Bitmap.createBitmap(width + rowPadding / pixelStride, height, Bitmap.Config.ARGB_8888)
            buffer.rewind()
            bmp.copyPixelsFromBuffer(buffer)
            Bitmap.createBitmap(bmp, 0, 0, width, height)
        } catch (e: Exception) {
            null
        }
    }
}
