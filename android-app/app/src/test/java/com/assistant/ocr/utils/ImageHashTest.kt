package com.assistant.ocr.utils

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ImageHashTest {

    @Test
    fun testHammingDistance_identicalHashes() {
        val hash1 = 0b10101010L
        val hash2 = 0b10101010L
        val distance = ImageHash.hammingDistance(hash1, hash2)
        assertEquals(0, distance)
    }

    @Test
    fun testHammingDistance_completelyDifferent() {
        val hash1 = 0x0000000000000000L
        val hash2 = 0xFFFFFFFFFFFFFFFFL.toLong()
        val distance = ImageHash.hammingDistance(hash1, hash2)
        assertEquals(64, distance)
    }

    @Test
    fun testHammingDistance_partialShift() {
        val hash1 = 0b1111L // 4 bits set
        val hash2 = 0b0000L // 0 bits set
        val distance = ImageHash.hammingDistance(hash1, hash2)
        assertEquals(4, distance)
    }

    @Test
    fun testHammingDistance_symmetry() {
        val hash1 = 0x123456789ABCDEFL
        val hash2 = 0xFEDCBA987654321L
        val distance1 = ImageHash.hammingDistance(hash1, hash2)
        val distance2 = ImageHash.hammingDistance(hash2, hash1)
        assertEquals(distance1, distance2)
    }
}
