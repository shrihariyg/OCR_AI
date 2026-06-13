package com.assistant.ocr.data

import android.content.Context
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class OcrRepository @Inject constructor(
    @ApplicationContext private val context: Context,
    private val questionDao: QuestionDao
) {
    // Expose cached queries database
    val cachedQuestions: Flow<List<QuestionCache>> = questionDao.getAllCachedQuestions()

    // Helper to build api instance dynamically based on saved settings
    private fun getApiInstance(baseUrl: String): OcrAssistantApi {
        val logging = HttpLoggingInterceptor().apply {
            level = HttpLoggingInterceptor.Level.BODY
        }
        val client = OkHttpClient.Builder()
            .addInterceptor(logging)
            .build()

        val normalizedUrl = if (baseUrl.endsWith("/")) baseUrl else "$baseUrl/"

        return Retrofit.Builder()
            .baseUrl(normalizedUrl)
            .client(client)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
            .create(OcrAssistantApi::class.java)
    }

    suspend fun getAnswer(
        question: String,
        provider: String?,
        options: String?,
        contextText: String?
    ): Result<AnswerResponse> = withContext(Dispatchers.IO) {
        val prefs = context.getSharedPreferences("ocr_assistant_prefs", Context.MODE_PRIVATE)
        val baseUrl = prefs.getString("backend_url", "http://localhost:8000") ?: "http://localhost:8000"
        val token = prefs.getString("auth_token", "ocr-assistant-secret-token-12345") ?: "ocr-assistant-secret-token-12345"

        try {
            val api = getApiInstance(baseUrl)
            val authHeader = "Bearer $token"
            val response = api.getAnswer(
                authHeader = authHeader,
                request = QuestionRequest(
                    question = question,
                    provider = if (provider.isNullOrBlank()) null else provider,
                    options = options,
                    context = contextText
                )
            )

            // Cache successfully generated answers locally
            val cacheEntity = QuestionCache(
                question = response.question,
                answer = response.answer,
                category = response.category,
                provider = response.provider
            )
            questionDao.insertQuestion(cacheEntity)

            Result.success(response)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun clearHistory() {
        withContext(Dispatchers.IO) {
            questionDao.clearCache()
        }
    }
}
