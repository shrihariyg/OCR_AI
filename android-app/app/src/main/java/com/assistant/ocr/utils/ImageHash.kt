package com.assistant.ocr.utils

import android.graphics.Bitmap
import android.graphics.Color

object ImageHash {
    /**
     * Compute average hash of a Bitmap.
     * Resizes image to 8x8, converts to grayscale, computes average, and outputs 64-bit Long hash.
     */
    fun computeAverageHash(bitmap: Bitmap): Long {
        val scaled = Bitmap.createScaledBitmap(bitmap, 8, 8, true)
        val pixels = IntArray(64)
        scaled.getPixels(pixels, 0, 8, 0, 0, 8, 8)
        
        // Convert to grayscale & compute sum
        val grays = IntArray(64)
        var sum = 0L
        for (i in 0 until 64) {
            val color = pixels[i]
            val r = Color.red(color)
            val g = Color.green(color)
            val b = Color.blue(color)
            // Luma formula
            val gray = (r * 0.299 + g * 0.587 + b * 0.114).toInt()
            grays[i] = gray
            sum += gray
        }
        
        val avg = sum / 64
        var hash = 0L
        for (i in 0 until 64) {
            if (grays[i] >= avg) {
                hash = hash or (1L shl i)
            }
        }
        
        scaled.recycle()
        return hash
    }

    /**
     * Calculates the number of different bits between two 64-bit hashes.
     * Values range from 0 (identical) to 64 (opposite).
     */
    fun hammingDistance(hash1: Long, hash2: Long): Int {
        var x = hash1 xor hash2
        var distance = 0
        while (x != 0L) {
            distance++
            x = x and (x - 1)
        }
        return distance
    }
}
