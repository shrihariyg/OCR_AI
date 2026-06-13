package com.assistant.ocr.ui

import android.graphics.Rect
import android.util.Size
import android.view.ViewGroup
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import com.assistant.ocr.utils.CameraAnalyzer
import java.util.concurrent.Executors

@Composable
fun CameraPreviewView(
    modifier: Modifier = Modifier,
    onTextDetected: (String) -> Unit,
    onStabilityChanged: (Boolean) -> Unit
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    
    var boundingBoxes by remember { mutableStateOf<List<Rect>>(emptyList()) }
    // Size of the analyzed frame (usually 640x480 or similar) for scaling bounds
    var frameSize by remember { mutableStateOf(Size(480, 640)) }

    val cameraExecutor = remember { Executors.newSingleThreadExecutor() }

    Box(modifier = modifier) {
        AndroidView(
            factory = { ctx ->
                PreviewView(ctx).apply {
                    layoutParams = ViewGroup.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                    )
                    scaleType = PreviewView.ScaleType.FILL_CENTER
                }
            },
            modifier = Modifier.fillMaxSize(),
            update = { previewView ->
                val cameraProviderFuture = ProcessCameraProvider.getInstance(context)
                cameraProviderFuture.addListener({
                    val cameraProvider = cameraProviderFuture.get()
                    
                    val preview = Preview.Builder().build().also {
                        it.setSurfaceProvider(previewView.surfaceProvider)
                    }

                    val imageAnalysis = ImageAnalysis.Builder()
                        .setTargetResolution(Size(720, 1280))
                        .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                        .build()

                    imageAnalysis.setAnalyzer(
                        cameraExecutor,
                        CameraAnalyzer(
                            onTextDetected = { text, rects ->
                                onTextDetected(text)
                                boundingBoxes = rects
                            },
                            onStabilityChanged = { stable ->
                                onStabilityChanged(stable)
                                if (!stable) {
                                    boundingBoxes = emptyList() // Clear bounds when camera moves
                                }
                            }
                        )
                    )

                    val cameraSelector = CameraSelector.DEFAULT_BACK_CAMERA

                    try {
                        cameraProvider.unbindAll()
                        cameraProvider.bindToLifecycle(
                            lifecycleOwner,
                            cameraSelector,
                            preview,
                            imageAnalysis
                        )
                    } catch (exc: Exception) {
                        exc.printStackTrace()
                    }
                }, ContextCompat.getMainExecutor(context))
            }
        )

        // Overlay canvas drawing text bounding boxes
        Canvas(modifier = Modifier.fillMaxSize()) {
            val canvasWidth = size.width
            val canvasHeight = size.height
            
            // Scalers to map frame coords to screen canvas size
            // Defaulting rotation scales: ML Kit analyzes rotated images, so width/height can swap
            val scaleX = canvasWidth / frameSize.width.toFloat()
            val scaleY = canvasHeight / frameSize.height.toFloat()

            for (rect in boundingBoxes) {
                // Draw rounded rectangles around detected text
                drawRoundRect(
                    color = Color(0xFF06B6D4), // cyan glow color
                    topLeft = Offset(rect.left * scaleX, rect.top * scaleY),
                    size = androidx.compose.ui.geometry.Size(
                        (rect.right - rect.left) * scaleX,
                        (rect.bottom - rect.top) * scaleY
                    ),
                    style = Stroke(width = 3f),
                    cornerRadius = androidx.compose.ui.geometry.CornerRadius(6f, 6f)
                )
            }
        }
    }
}
