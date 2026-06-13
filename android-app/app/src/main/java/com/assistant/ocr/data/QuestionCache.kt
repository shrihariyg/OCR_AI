package com.assistant.ocr.data

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "question_cache")
data class QuestionCache(
    @PrimaryKey(autoGenerate = true) val id: Int = 0,
    val question: String,
    val answer: String,
    val category: String,
    val provider: String,
    val timestamp: Long = System.currentTimeMillis()
)
