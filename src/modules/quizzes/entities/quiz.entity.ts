import { AfterLoad, Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { chuanHoaLuaChon, GIU_DANG_DOI_TUONG } from '../../../common/luaChon';
import { BaseEntityCommon } from '../../../common/entities/base.entity';
import { Lesson } from '../../lessons/entities/lesson.entity';

@Entity('quizzes')
export class Quiz extends BaseEntityCommon {
  @Column({ type: 'bigint', unsigned: true })
  lessonId: number;

  @Column({ type: 'text' })
  questionText: string;

  @Column({
    type: 'enum',
    enum: [
      'single_choice',
      'multiple_choice',
      'true_false',
      'drag_drop',
      'image_choice',
      'matching',
      'fill_blank',
      'table_fill',
      'number_line',
      'sorting',
      'cross_out',
      'coloring',
      'puzzle',
      'game',
      'counting',
      'find_errors',
      'trace_number',
      'letter_tracing',
      'trace_sentence',
      'chon_o',
    ],
    default: 'single_choice',
  })
  questionType:
    | 'single_choice'
    | 'multiple_choice'
    | 'true_false'
    | 'drag_drop'
    | 'image_choice'
    | 'matching'
    | 'fill_blank'
    | 'table_fill'
    | 'number_line'
    | 'sorting'
    | 'cross_out'
    | 'coloring'
    | 'puzzle'
    | 'game'
    | 'counting'
    | 'find_errors'
    | 'trace_number'
    | 'letter_tracing'
    | 'trace_sentence'
    | 'chon_o';

  @Column({
    type: 'enum',
    enum: ['easy', 'medium', 'hard'],
    default: 'easy',
  })
  difficultyLevel: 'easy' | 'medium' | 'hard';

  @Column({ length: 255, nullable: true })
  questionImageUrl?: string;

  @Column({ length: 500, nullable: true })
  questionAudioUrl?: string;

  @Column({ length: 500, nullable: true })
  explanationAudioUrl?: string;

  @Column({ type: 'json', nullable: true })
  optionsJson?: Record<string, unknown>[];

  @Column({ type: 'json', nullable: true })
  correctAnswerJson?: unknown;

  @Column({ type: 'text', nullable: true })
  explanation?: string;

  @Column({ type: 'tinyint', unsigned: true, default: 1 })
  exerciseNumber: number;

  @Column({ type: 'int', unsigned: true, default: 10 })
  points: number;

  @Column({ type: 'int', unsigned: true, default: 1 })
  sortOrder: number;

  @Column({ default: true })
  isActive: boolean;

  @ManyToOne(() => Lesson, (lesson) => lesson.quizzes, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lessonId' })
  lesson: Lesson;

  /** Lựa chọn lưu dạng đối tượng {A:'…'} / chuỗi JSON / mảng chữ → [{ key, text }] (xem common/luaChon.ts). */
  @AfterLoad()
  chuanHoaSauKhiDoc() {
    // Câu đếm / bảng điền số cố ý lưu dạng đối tượng ({d1:'🟥'}) và trang đã đọc đúng dạng đó → giữ nguyên.
    if (this.optionsJson == null || GIU_DANG_DOI_TUONG.has(this.questionType)) return;
    this.optionsJson = chuanHoaLuaChon(this.optionsJson) ?? this.optionsJson;
  }
}
