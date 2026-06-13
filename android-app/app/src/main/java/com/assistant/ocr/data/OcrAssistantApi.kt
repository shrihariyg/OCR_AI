package com.assistant.ocr.data

import retrofit2.http.Body
import retrofit2.http.Header
import retrofit2.http.POST

data class QuestionRequest(
    val question: String,
    val provider: String? = null,
    val options: String? = null,
    val context: String? = null
)

data class AnswerResponse(
    val question: String,
    val answer: String,
    val category: String,
    val provider: String,
    val cached: Boolean,
    val latency_ms: Double
)

interface OcrAssistantApi {
    @POST("answer")
    suspend fun getAnswer(
        @Header("Authorization") authHeader: String,
        @Body request: QuestionRequest
    ): AnswerResponse
}
