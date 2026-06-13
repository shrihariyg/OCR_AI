package com.assistant.ocr.data

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Dao
interface QuestionDao {
    @Query("SELECT * FROM question_cache ORDER BY timestamp DESC")
    fun getAllCachedQuestions(): Flow<List<QuestionCache>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertQuestion(cache: QuestionCache)

    @Query("DELETE FROM question_cache")
    suspend fun clearCache()
}
